const fs=require("fs");fs.rmSync("www",{recursive:true,force:true});fs.mkdirSync("www");
for(const f of ["index.html","css","js","assets"])fs.cpSync(f,"www/"+f,{recursive:true});
