using namespace System.Drawing
using namespace System.Drawing.Drawing2D
using namespace System.Drawing.Imaging

param([switch]$RegionalOnly)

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
if (!$RegionalOnly) {
    Write-EnemyAtlas 'devices' 4 100 @(
        @(42,34,324,301), @(417,26,264,313), @(730,54,333,282), @(1105,29,301,310),
        @(61,432,286,193), @(390,364,310,308), @(716,375,362,294), @(1148,359,227,310),
        @(34,689,328,341), @(392,710,294,306), @(702,765,338,240), @(1068,717,376,301)
    )
    Write-EnemyAtlas 'guardians' 2 200 @(
        @(12,97,604,405), @(619,116,634,346), @(5,665,618,541), @(646,663,584,525)
    )
}
# Slots 28-39, then 40-47, in the same order as the encounter journal.
Write-EnemyAtlas 'regions' 4 100 @(
    @(8,37,343,280), @(374,28,339,291), @(747,46,307,283), @(1092,42,349,288),
    @(28,377,306,313), @(363,383,355,320), @(730,384,347,304), @(1090,406,349,284),
    @(22,763,317,275), @(356,748,369,306), @(762,741,290,325), @(1106,751,326,287)
)
Write-EnemyAtlas 'relay' 4 128 @(
    @(24,27,403,358), @(468,42,395,354), @(900,68,414,341), @(1364,27,385,393),
    @(14,470,412,388), @(463,509,403,321), @(880,456,451,391), @(1410,452,285,406)
)
