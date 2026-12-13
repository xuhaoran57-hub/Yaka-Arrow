using namespace System.Drawing
using namespace System.Drawing.Drawing2D
using namespace System.Drawing.Imaging

# Run from any directory. Crop at the actual gutters in the generated sheets.
# Keep the aspect ratio and centre of each hull, leaving 5% for transparent edges.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$art = Join-Path $PSScriptRoot '../art'

function Write-EnemyAtlas([string]$Name, [int]$Columns, [int]$Edge, [array]$Frames) {
    $source = [Bitmap]::new((Join-Path $art "masters/$Name.png"))
    $sheet = [Bitmap]::new($Edge*$Columns, $Edge*($Frames.Count/$Columns), [PixelFormat]::Format32bppArgb)
    $graphics = [Graphics]::FromImage($sheet)
    try {
        $graphics.InterpolationMode = [InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [PixelOffsetMode]::Half
        $graphics.CompositingMode = [CompositingMode]::SourceCopy
        for ($i=0; $i -lt $Frames.Count; $i++) {
            $x,$y,$w,$h = $Frames[$i]
            $scale = 0.9*$Edge/[Math]::Max($w,$h)
            $width = [int]($w*$scale)
            $height = [int]($h*$scale)
            $left = $Edge*($i%$Columns)+[Math]::Floor(($Edge-$width)/2)
            $top = $Edge*[Math]::Floor($i/$Columns)+[Math]::Floor(($Edge-$height)/2)
            $dest = [Rectangle]::new($left,$top,$width,$height)
            $graphics.DrawImage($source,$dest,$x,$y,$w,$h,[GraphicsUnit]::Pixel)
        }
        $graphics.Flush()
        # Suppress stray translucent pixels at the small on-deck scale.
        for ($y=0; $y -lt $sheet.Height; $y++) {
            for ($x=0; $x -lt $sheet.Width; $x++) {
                $color=$sheet.GetPixel($x,$y)
                if ($color.A -gt 0 -and $color.A -lt 55) {
                    $sheet.SetPixel($x,$y,[Color]::FromArgb(0,0,0,0))
                } elseif ($color.A -gt 220 -and $color.A -lt 255) {
                    $sheet.SetPixel($x,$y,[Color]::FromArgb(255,$color))
                }
            }
        }
        $sheet.Save((Join-Path $art "arcade/$Name.png"),[ImageFormat]::Png)
    } finally {
        $graphics.Dispose()
        $sheet.Dispose()
        $source.Dispose()
    }
}
Write-EnemyAtlas 'devices' 4 100 @(
    @(42,34,324,301), @(417,26,264,313), @(730,54,333,282), @(1105,29,301,310),
    @(61,432,286,193), @(390,364,310,308), @(716,375,362,294), @(1148,359,227,310),
    @(34,689,328,341), @(392,710,294,306), @(702,765,338,240), @(1068,717,376,301)
)
Write-EnemyAtlas 'guardians' 2 200 @(
    @(12,97,604,405), @(619,116,634,346), @(5,665,618,541), @(646,663,584,525)
)
