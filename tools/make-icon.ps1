# Draws res\app.ico: a blue rounded square with a calendar page and a green bar of days off, as PNG images from 16 to 256 px.
# Rerun after changing the design, then rebuild.
#   powershell -ExecutionPolicy Bypass -File tools\make-icon.ps1
# ASCII-only on purpose: PowerShell 5.1 reads a BOM-less .ps1 as the ANSI codepage.
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$sizes = 16, 20, 24, 32, 40, 48, 64, 256
$pngs = New-Object 'System.Collections.Generic.List[byte[]]'

function P([single]$x, [single]$y) { New-Object System.Drawing.PointF ($x * $script:w), ($y * $script:w) }

foreach ($s in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Rounded square filling the image, corner radius ~23%.
    $script:w = [single]$s
    $w = $script:w
    $r = $w * 0.23
    $d = 2 * $r
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($w - $d, 0, $d, $d, 270, 90)
    $path.AddArc($w - $d, $w - $d, $d, $d, 0, 90)
    $path.AddArc(0, $w - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $rect = New-Object System.Drawing.RectangleF 0, 0, $w, $w
    $top = [System.Drawing.ColorTranslator]::FromHtml('#3b7ff0')
    $bottom = [System.Drawing.ColorTranslator]::FromHtml('#1d43a6')
    $fill = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $top, $bottom, ([single]60)
    $g.FillPath($fill, $path)

    # A white calendar page with a red top band, and a green bar across it: days off in a row.
    function RoundRect([single]$x, [single]$y, [single]$rw, [single]$rh, [single]$rr) {
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        $dd = 2 * $rr
        $p.AddArc($x, $y, $dd, $dd, 180, 90)
        $p.AddArc($x + $rw - $dd, $y, $dd, $dd, 270, 90)
        $p.AddArc($x + $rw - $dd, $y + $rh - $dd, $dd, $dd, 0, 90)
        $p.AddArc($x, $y + $rh - $dd, $dd, $dd, 90, 90)
        $p.CloseFigure()
        return $p
    }
    $page = RoundRect ($w * 0.18) ($w * 0.2) ($w * 0.64) ($w * 0.62) ($w * 0.09)
    $g.FillPath([System.Drawing.Brushes]::White, $page)
    $g.SetClip($page)
    $red = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#e5534b'))
    $g.FillRectangle($red, $w * 0.18, $w * 0.2, $w * 0.64, $w * 0.16)
    $g.ResetClip()
    $green = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#2fa86a'))
    $bar = RoundRect ($w * 0.26) ($w * 0.47) ($w * 0.48) ($w * 0.15) ($w * 0.06)
    $g.FillPath($green, $bar)
    if ($s -ge 32) {
        $grey = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#c3cad6'))
        foreach ($cx in 0.26, 0.43, 0.6) {
            $g.FillRectangle($grey, $w * $cx, $w * 0.68, $w * 0.14, $w * 0.06)
        }
    }

    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $pngs.Add($ms.ToArray())
}

# ICO: header, one 16-byte entry per image, then the PNG data.
$out = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $out
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $px = [byte]($sizes[$i] % 256)   # 256 is written as 0
    $bw.Write($px); $bw.Write($px); $bw.Write([byte]0); $bw.Write([byte]0)
    $bw.Write([uint16]1); $bw.Write([uint16]32)
    $bw.Write([uint32]$pngs[$i].Length); $bw.Write([uint32]$offset)
    $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
New-Item -ItemType Directory -Force -Path (Join-Path $root "res") | Out-Null
$ico = Join-Path $root "res\app.ico"
[System.IO.File]::WriteAllBytes($ico, $out.ToArray())
Write-Host "Wrote $ico ($([math]::Round($out.Length / 1KB)) KB)"
