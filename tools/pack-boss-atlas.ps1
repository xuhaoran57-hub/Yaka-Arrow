# Rebuild the two runtime sprite sheets from the transparent, full-size masters.
# The pivot coordinates in boss-art.js refer to the masters, including the gaps between rows.
using namespace System.Drawing
using namespace System.Drawing.Drawing2D
using namespace System.Drawing.Imaging
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$art = Join-Path $PSScriptRoot '../art'

function Export-BossSheet([string]$Name, [int]$Width, [int]$Height, [scriptblock]$Pack) {
    $source = [Bitmap]::new((Join-Path $art "masters/$Name.png"))
    $sheet = [Bitmap]::new($Width, $Height, [PixelFormat]::Format32bppArgb)
    try {
        $g = [Graphics]::FromImage($sheet)
        try {
            $g.CompositingMode = [CompositingMode]::SourceCopy
            $g.InterpolationMode = [InterpolationMode]::HighQualityBicubic
            $g.PixelOffsetMode = [PixelOffsetMode]::Half
            & $Pack $source $g
        } finally { $g.Dispose() }
        # Discard sub-pixel alpha noise outside the silhouettes, keeping antialiased edges.
        for ($y = 0; $y -lt $Height; $y++) {
            for ($x = 0; $x -lt $Width; $x++) {
                $c = $sheet.GetPixel($x, $y)
                if ($c.A -lt 18) { $sheet.SetPixel($x, $y, [Color]::FromArgb(0)) }
                elseif ($c.A -ge 238) { $sheet.SetPixel($x, $y, [Color]::FromArgb(255, $c)) }
            }
        }
        $sheet.Save((Join-Path $art "arcade/$Name.png"), [ImageFormat]::Png)
    } finally {
        $sheet.Dispose()
        $source.Dispose()
    }
}

Export-BossSheet 'boss-hulls' 384 612 {
    param($source, $g)
    if ($source.Width -ne 1024 -or $source.Height -ne 1536) { throw 'Unexpected hull master size' }
    # Pack 512 x 408 cells at 3/8 resolution. The conductor's crest crosses the nominal 4th row.
    $origin = @(-16, 368, 736, 1128)
    $cut = @(0, 376, 752, 1128, 1536)
    for ($row = 0; $row -lt 4; $row++) {
        $y = $cut[$row]
        $h = $cut[$row + 1] - $y
        $target = [Rectangle]::new(0, $row * 153 + ($y - $origin[$row]) * 3/8, 384, $h * 3/8)
        $g.DrawImage($source, $target, 0, $y, 1024, $h, [GraphicsUnit]::Pixel)
    }
}
Export-BossSheet 'boss-parts' 320 240 {
    param($source, $g)
    if ($source.Width -ne 1448 -or $source.Height -ne 1086) { throw 'Unexpected part master size' }
    $g.DrawImage($source, [Rectangle]::new(0, 0, 320, 240), 0, 0, 1448, 1086, [GraphicsUnit]::Pixel)
}
