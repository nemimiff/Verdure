param(
  [int]$Port = 8080,
  [string]$Root = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
} catch {
  # Ignore if host does not allow changing console encoding
}

if ([string]::IsNullOrWhiteSpace($Root)) {
  $Root = Split-Path -Parent $PSScriptRoot
}

$rootFull = [System.IO.Path]::GetFullPath($Root)
$sep = [System.IO.Path]::DirectorySeparatorChar
$rootPrefix = if ($rootFull.EndsWith($sep)) { $rootFull } else { $rootFull + $sep }

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.htm'         = 'text/html; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.mjs'         = 'application/javascript; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.jpeg'        = 'image/jpeg'
  '.webp'        = 'image/webp'
  '.gif'         = 'image/gif'
  '.ico'         = 'image/x-icon'
  '.ttf'         = 'font/ttf'
  '.otf'         = 'font/otf'
  '.woff'        = 'font/woff'
  '.woff2'       = 'font/woff2'
  '.txt'         = 'text/plain; charset=utf-8'
  '.md'          = 'text/plain; charset=utf-8'
}

function Send-HttpResponse {
  param(
    [Parameter(Mandatory = $true)][System.Net.Sockets.NetworkStream]$Stream,
    [Parameter(Mandatory = $true)][int]$StatusCode,
    [Parameter(Mandatory = $true)][string]$StatusText,
    [Parameter(Mandatory = $true)][string]$ContentType,
    [Parameter(Mandatory = $true)][byte[]]$Body,
    [bool]$IncludeBody = $true,
    [string]$ExtraHeaders = ''
  )

  $headerBuilder = New-Object System.Text.StringBuilder
  [void]$headerBuilder.AppendFormat("HTTP/1.1 {0} {1}`r`n", $StatusCode, $StatusText)
  [void]$headerBuilder.AppendFormat("Content-Type: {0}`r`n", $ContentType)
  [void]$headerBuilder.AppendFormat("Content-Length: {0}`r`n", $Body.Length)
  [void]$headerBuilder.Append("Cache-Control: no-store, no-cache, must-revalidate`r`n")
  [void]$headerBuilder.Append("X-Content-Type-Options: nosniff`r`n")
  if (-not [string]::IsNullOrEmpty($ExtraHeaders)) {
    [void]$headerBuilder.Append($ExtraHeaders)
  }
  [void]$headerBuilder.Append("Connection: close`r`n`r`n")

  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerBuilder.ToString())
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($IncludeBody -and $Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

function Send-TextResponse {
  param(
    [Parameter(Mandatory = $true)][System.Net.Sockets.NetworkStream]$Stream,
    [Parameter(Mandatory = $true)][int]$StatusCode,
    [Parameter(Mandatory = $true)][string]$StatusText,
    [Parameter(Mandatory = $true)][string]$Message,
    [bool]$IncludeBody = $true,
    [string]$ExtraHeaders = ''
  )

  $body = [System.Text.Encoding]::UTF8.GetBytes($Message)
  Send-HttpResponse -Stream $Stream -StatusCode $StatusCode -StatusText $StatusText -ContentType 'text/plain; charset=utf-8' -Body $body -IncludeBody $IncludeBody -ExtraHeaders $ExtraHeaders
}

function Handle-HttpClient {
  param(
    [Parameter(Mandatory = $true)][System.Net.Sockets.TcpClient]$Client
  )

  $stream = $null
  $reader = $null
  try {
    $Client.ReceiveTimeout = 3000
    $Client.SendTimeout = 5000
    $stream = $Client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)

    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) {
      return
    }

    while ($true) {
      $line = $reader.ReadLine()
      if ([string]::IsNullOrEmpty($line)) {
        break
      }
    }

    $parts = $requestLine.Split(' ')
    if ($parts.Length -lt 2) {
      Send-TextResponse -Stream $stream -StatusCode 400 -StatusText 'Bad Request' -Message '400 Bad Request'
      return
    }

    $method = $parts[0].ToUpperInvariant()
    $rawTarget = $parts[1]
    $includeBody = ($method -ne 'HEAD')

    if ($method -ne 'GET' -and $method -ne 'HEAD') {
      Send-TextResponse -Stream $stream -StatusCode 405 -StatusText 'Method Not Allowed' -Message '405 Method Not Allowed' -IncludeBody $includeBody -ExtraHeaders "Allow: GET, HEAD`r`n"
      return
    }

    $qIndex = $rawTarget.IndexOf('?')
    if ($qIndex -ge 0) {
      $rawTarget = $rawTarget.Substring(0, $qIndex)
    }
    $hIndex = $rawTarget.IndexOf('#')
    if ($hIndex -ge 0) {
      $rawTarget = $rawTarget.Substring(0, $hIndex)
    }

    $decodedPath = [System.Uri]::UnescapeDataString($rawTarget)
    $relPath = $decodedPath.TrimStart('/').Replace('/', $sep)
    if ([string]::IsNullOrEmpty($relPath) -or $relPath.EndsWith($sep)) {
      $relPath = $relPath + 'index.html'
    }

    $candidatePath = [System.IO.Path]::GetFullPath((Join-Path $rootFull $relPath))
    if (-not $candidatePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-TextResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -Message '403 Forbidden' -IncludeBody $includeBody
      return
    }

    $gitPrefix = $rootPrefix + '.git' + $sep
    if ($candidatePath.Equals($rootPrefix + '.git', [System.StringComparison]::OrdinalIgnoreCase) -or $candidatePath.StartsWith($gitPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-TextResponse -Stream $stream -StatusCode 403 -StatusText 'Forbidden' -Message '403 Forbidden' -IncludeBody $includeBody
      return
    }

    if (Test-Path -LiteralPath $candidatePath -PathType Container) {
      $candidatePath = Join-Path $candidatePath 'index.html'
    }

    if (-not (Test-Path -LiteralPath $candidatePath -PathType Leaf)) {
      Send-TextResponse -Stream $stream -StatusCode 404 -StatusText 'Not Found' -Message '404 Not Found' -IncludeBody $includeBody
      return
    }

    $ext = [System.IO.Path]::GetExtension($candidatePath).ToLowerInvariant()
    $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
    $bodyBytes = [System.IO.File]::ReadAllBytes($candidatePath)
    Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText 'OK' -ContentType $contentType -Body $bodyBytes -IncludeBody $includeBody
  } catch {
    # Client disconnected or malformed request; keep server running
  } finally {
    if ($null -ne $reader) { $reader.Dispose() }
    if ($null -ne $stream) { $stream.Dispose() }
    $Client.Close()
  }
}

Write-Output 'VERDURE ローカルサーバーを起動します...'

$v4Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$v6Listener = $null

try {
  $v4Listener.Start(64)
} catch {
  Write-Error "ポート $Port を使用できません。別プロセスが起動中の場合は停止するか、-Port で別ポートを指定してください。詳細: $($_.Exception.Message)"
  exit 1
}

try {
  if ([System.Net.Sockets.Socket]::OSSupportsIPv6) {
    $v6Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::IPv6Loopback, $Port)
    $v6Listener.Start(64)
  }
} catch {
  $v6Listener = $null
}

Write-Output "VERDURE ローカルサーバー起動完了: http://localhost:$Port/"
Write-Output "配信ルート: $rootFull"
Write-Output '停止するには Ctrl+C を押してください。'

try {
  while ($true) {
    $handled = $false
    while ($v4Listener.Pending()) {
      $client = $v4Listener.AcceptTcpClient()
      Handle-HttpClient -Client $client
      $handled = $true
    }
    if ($null -ne $v6Listener) {
      while ($v6Listener.Pending()) {
        $client = $v6Listener.AcceptTcpClient()
        Handle-HttpClient -Client $client
        $handled = $true
      }
    }
    if (-not $handled) {
      Start-Sleep -Milliseconds 15
    }
  }
} finally {
  $v4Listener.Stop()
  if ($null -ne $v6Listener) {
    $v6Listener.Stop()
  }
}
