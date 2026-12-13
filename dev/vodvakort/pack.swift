// Pakkar skyggingu og vöðvahópum í eina ógegnsæja PNG: R = skygging, G = hópur * 32, B = gegnsæi (alpha).
// Notkun: swift pack.swift <out_dir> <úttak.png> <breidd á mynd>
import AppKit
let a = CommandLine.arguments, dir = a[1], out = a[2], W = Int(a[3])!
func load(_ p: String) -> (Int, Int, [UInt8]) {
  let img = NSImage(contentsOfFile: p)!; var r = NSRect(origin: .zero, size: img.size)
  let cg = img.cgImage(forProposedRect: &r, context: nil, hints: nil)!
  let w = cg.width, h = cg.height; var px = [UInt8](repeating: 0, count: w * h * 4)
  let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h)); return (w, h, px)
}
let pal: [(Double, Double, Double)] = [(124,124,124), (255,0,0), (0,255,0), (0,0,255), (255,255,0), (255,0,255), (0,255,255), (255,255,255)]
var views: [[UInt8]] = []; var H = 0
for v in ["front", "back"] {
  let (sw, sh, s) = load("\(dir)/shade_\(v).png"), (_, _, id) = load("\(dir)/id_\(v).png")
  H = Int((Double(W) * Double(sh) / Double(sw)).rounded())
  let sx = Double(sw) / Double(W), sy = Double(sh) / Double(H)
  var o = [UInt8](repeating: 0, count: W * H * 4)
  for y in 0..<H { for x in 0..<W {
    // Skygging og gegnsæi: meðaltal yfir upprunalegu punktana
    let x0 = Int(Double(x) * sx), x1 = max(x0 + 1, Int(Double(x + 1) * sx)), y0 = Int(Double(y) * sy), y1 = max(y0 + 1, Int(Double(y + 1) * sy))
    var lum = 0.0, al = 0.0, votes = [Int](repeating: 0, count: 8)
    for yy in y0..<min(y1, sh) { for xx in x0..<min(x1, sw) {
      let i = (yy * sw + xx) * 4, A = Double(s[i + 3]) / 255
      lum += Double(s[i]) ; al += A          // premultiplied: s[i] = lum * A
      if id[i + 3] > 128 {
        let r = Double(id[i]) * 255 / Double(id[i + 3]), g = Double(id[i + 1]) * 255 / Double(id[i + 3]), b = Double(id[i + 2]) * 255 / Double(id[i + 3])
        var best = 0, bd = 1e9
        for (k, c) in pal.enumerated() { let d = (r - c.0) * (r - c.0) + (g - c.1) * (g - c.1) + (b - c.2) * (b - c.2); if d < bd { bd = d; best = k } }
        votes[best] += 1
      }
    }}
    let n = Double((min(y1, sh) - y0) * (min(x1, sw) - x0)), aa = al / n
    let j = (y * W + x) * 4
    o[j] = aa > 0 ? UInt8(min(255, (lum / al).rounded())) : 0
    o[j + 1] = UInt8(votes.enumerated().max(by: { $0.element < $1.element })!.offset * 32)
    o[j + 2] = UInt8((aa * 255).rounded()); o[j + 3] = 255
  }}
  views.append(o)
}
var outPx = [UInt8](repeating: 0, count: 2 * W * H * 4)
for y in 0..<H { for x in 0..<W { for c in 0..<4 {
  outPx[(y * 2 * W + x) * 4 + c] = views[0][(y * W + x) * 4 + c]; outPx[(y * 2 * W + W + x) * 4 + c] = views[1][(y * W + x) * 4 + c]
}}}
let ctx = CGContext(data: &outPx, width: 2 * W, height: H, bitsPerComponent: 8, bytesPerRow: 2 * W * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
print("packed", 2 * W, H)
