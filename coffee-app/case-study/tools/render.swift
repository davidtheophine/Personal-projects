import PDFKit
import AppKit
let args = CommandLine.arguments
let doc = PDFDocument(url: URL(fileURLWithPath: args[1]))!
print("pages:", doc.pageCount)
for s in args[3...] {
  let i = Int(s)! - 1
  let page = doc.page(at: i)!
  let img = page.thumbnail(of: NSSize(width: 1920, height: 1080), for: .mediaBox)
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(args[2])/small-\(s).png"))
}
