param(
    [Parameter(Mandatory)][ValidateSet('staging', 'prod')][string]$Environment,
    [Parameter(Mandatory)][ValidatePattern('^\d{12}$')][string]$AccountId,
    [Parameter(Mandatory)][ValidateSet('init', 'plan', 'apply', 'output', 'destroy')][string]$Action,
    [string]$AwsProfile = 'default',
    [string]$Tofu = 'tofu',
    [string]$Region = 'us-east-1'
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$originalProfile = [Environment]::GetEnvironmentVariable('AWS_PROFILE', 'Process')
$originalRegion = [Environment]::GetEnvironmentVariable('AWS_REGION', 'Process')
function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE)." }
}
Push-Location $root
try {
    $env:AWS_PROFILE = $AwsProfile
    $env:AWS_REGION = $Region
    $identity = (Invoke-Checked 'aws' @('sts', 'get-caller-identity', '--output', 'json')) | ConvertFrom-Json
    if ($identity.Account -ne $AccountId) { throw 'AWS account differs from the explicitly selected account. No infrastructure changed.' }
    # Keep the existing account-qualified lab state as staging; no state copy or duplicate ownership.
    $workspace = if ($Environment -eq 'staging') { "lab-$AccountId" } else { "prod-$AccountId" }
    Invoke-Checked $Tofu @('-chdir=infra', 'init', '-input=false', '-no-color')
    $workspaces = Invoke-Checked $Tofu @('-chdir=infra', 'workspace', 'list', '-no-color')
    $exists = @($workspaces | ForEach-Object { ($_ -replace '^\s*\*?\s*', '').Trim() }) -contains $workspace
    if (-not $exists) {
        if ($Action -notin @('init', 'plan')) { throw 'Workspace missing. Run init or plan first; no existing state will be substituted.' }
        Invoke-Checked $Tofu @('-chdir=infra', 'workspace', 'new', $workspace)
    } else { Invoke-Checked $Tofu @('-chdir=infra', 'workspace', 'select', $workspace) }
    if ($Action -eq 'init') { return }
    $variables = "-var-file=environments/$Environment.tfvars.example"
    $planName = "$workspace.tfplan"
    if ($Action -eq 'output') {
        Invoke-Checked $Tofu @('-chdir=infra', 'output', '-json')
        return
    }
    # State backups are local and ignored; do not put state or plans in evidence/ or Git.
    $backupDirectory = Join-Path $root '.tools/state-backups'
    $null = New-Item -ItemType Directory -Path $backupDirectory -Force
    $localState = Join-Path $root "infra/terraform.tfstate.d/$workspace/terraform.tfstate"
    if (Test-Path -LiteralPath $localState) {
        $state = Invoke-Checked $Tofu @('-chdir=infra', 'state', 'pull')
        [System.IO.File]::WriteAllText((Join-Path $backupDirectory "$workspace-$(Get-Date -Format 'yyyyMMdd-HHmmss-fff').json"), ($state -join "`n"), [System.Text.UTF8Encoding]::new($false))
    }
    if ($Action -eq 'plan') {
        Invoke-Checked $Tofu @('-chdir=infra', 'plan', '-input=false', '-no-color', $variables, "-out=$planName")
    } elseif ($Action -eq 'apply') {
        if (-not (Test-Path -LiteralPath (Join-Path $root "infra/$planName"))) { throw 'Saved plan missing. Run plan and inspect it first.' }
        # Bind the saved plan to both the selected account and environment before any mutation.
        $plan = (Invoke-Checked $Tofu @('-chdir=infra', 'show', '-json', $planName)) | ConvertFrom-Json
        if ($plan.variables.environment.value -ne $Environment) { throw 'Saved plan belongs to another environment.' }
        $plannedAccount = $plan.planned_values.outputs.aws_account_id.value
        if ($plannedAccount -ne $AccountId) { throw 'Saved plan belongs to another AWS account.' }
        Invoke-Checked $Tofu @('-chdir=infra', 'apply', '-no-color', $variables, $planName)
    } else {
        Write-Host "Destroy target: account=$AccountId environment=$Environment workspace=$workspace"
        # Interactive OpenTofu confirmation is intentionally retained; never pass -auto-approve.
        Invoke-Checked $Tofu @('-chdir=infra', 'destroy', '-no-color', $variables)
    }
} finally {
    [Environment]::SetEnvironmentVariable('AWS_PROFILE', $originalProfile, 'Process')
    [Environment]::SetEnvironmentVariable('AWS_REGION', $originalRegion, 'Process')
    Pop-Location
}
