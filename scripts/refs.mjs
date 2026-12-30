// 生成参考画面：node refs.mjs <html> <起> <止> <输出.bin>（由 build.py 调用）
import{open}from'./browser.mjs';import fs from'fs';const[h,a,b,o]=process.argv.slice(2);let p;try{p=await open(h);const r=[];for(let i=+a;i<+b;i++)r.push(await p.bytes(`sample(CKT[${i}])`));fs.writeFileSync(o,Buffer.concat(r))}catch(e){console.log('参考画面出错：'+e.message);process.exitCode=1}finally{await p?.close();process.exit()}
