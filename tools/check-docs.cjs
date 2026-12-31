const fs=require('node:fs')
const assert=require('node:assert/strict')
const read=file=>fs.readFileSync(file,'utf8')
const version=read('Cargo.toml').match(/^version = "([\d.]+)"/m)[1]
const doc=read('README.md')
assert.ok(read('Cargo.lock').includes(`name = "bullet-journal"\nversion = "${version}"`)||
  read('Cargo.lock').includes(`name = "bullet-journal"\r\nversion = "${version}"`))
const archive=`Bullet-Journal-${version}-Windows-x64.zip`
for(const text of [`/releases/download/v${version}/${archive}`,`В версии ${version}`,`SHA-256 архива версии ${version}:`,'downloads.json','t.me/']){
  assert.ok(doc.includes(text),text)
}
for(const [,file] of doc.matchAll(/\]\((screenshots\/[^)]+)\)/g))assert.ok(fs.existsSync(file),file)
assert.ok(read('TRANSLATING.md').includes(version))
if(process.argv[2]){
  const manifest=JSON.parse(read(process.argv[2]))
  assert.equal(manifest.version,version)
  assert.ok(doc.includes(manifest.sha256.toLowerCase()))
  const zip=require('node:path').join(require('node:path').dirname(process.argv[2]),archive)
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),manifest.sha256.toLowerCase())
}
console.log(`Documentation ${version} OK`)
