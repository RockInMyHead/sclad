$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Agent = Join-Path $Root "tools\qr-print-agent.mjs"
$TaskName = "OpenFactoryQrPrintAgent"
$CertDir = Join-Path $env:USERPROFILE ".open-factory\qr-print-agent"
$CertPath = Join-Path $CertDir "localhost.crt"
$KeyPath = Join-Path $CertDir "localhost.key"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js не найден. Установите Node.js LTS и запустите установку снова."
}

if (-not (Test-Path $Agent)) {
  throw "Не найден qr-print-agent.mjs: $Agent"
}

New-Item -ItemType Directory -Force -Path $CertDir | Out-Null

if (-not (Test-Path $CertPath) -or -not (Test-Path $KeyPath)) {
  Add-Type -AssemblyName System.Security
  $rsa = [System.Security.Cryptography.RSA]::Create(2048)
  $subject = [System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new("CN=localhost, O=Open-Factory")
  $request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
    $subject,
    $rsa,
    [System.Security.Cryptography.HashAlgorithmName]::SHA256,
    [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
  )
  $request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new(
      [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature -bor
      [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyEncipherment,
      $true
    )
  )
  $eku = [System.Security.Cryptography.OidCollection]::new()
  [void]$eku.Add([System.Security.Cryptography.Oid]::new("1.3.6.1.5.5.7.3.1"))
  $request.CertificateExtensions.Add(
    [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($eku, $false)
  )
  $san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddDnsName("localhost")
  $san.AddIpAddress([System.Net.IPAddress]::Parse("127.0.0.1"))
  $request.CertificateExtensions.Add($san.Build())

  $cert = $request.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddDays(825))
  $certPem = "-----BEGIN CERTIFICATE-----`n" +
    [Convert]::ToBase64String($cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert), [Base64FormattingOptions]::InsertLineBreaks) +
    "`n-----END CERTIFICATE-----`n"
  $keyPem = "-----BEGIN PRIVATE KEY-----`n" +
    [Convert]::ToBase64String($rsa.ExportPkcs8PrivateKey(), [Base64FormattingOptions]::InsertLineBreaks) +
    "`n-----END PRIVATE KEY-----`n"
  [IO.File]::WriteAllText($CertPath, $certPem)
  [IO.File]::WriteAllText($KeyPath, $keyPem)

  Import-Certificate -FilePath $CertPath -CertStoreLocation Cert:\CurrentUser\Root | Out-Null
}

$Node = (Get-Command node).Source
$Action = New-ScheduledTaskAction -Execute $Node -Argument "`"$Agent`""
$Trigger = New-ScheduledTaskTrigger -AtLogOn
$Principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel LeastPrivilege
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Principal $Principal -Settings $Settings -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

Write-Host "Open-Factory QR print agent установлен и запущен."
Write-Host "Проверка HTTP:  http://127.0.0.1:37931/health"
Write-Host "Проверка HTTPS: https://127.0.0.1:37932/health"
Write-Host "Если браузер ругается на сертификат localhost, откройте https://127.0.0.1:37932/health и разрешите сертификат."
