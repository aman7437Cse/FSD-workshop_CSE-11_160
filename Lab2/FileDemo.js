import fs from "node:fs/promises";
const filePath="data.txt";
async function CreateFile(content){
    try{
    await fs.writeFile(filePath,content,"utf8")
    console.log("file created :)");
    }

catch(err){
    console.log("File created")
}
}
async function ReadFile(){
    try{
   const data = await fs.readFile(filePath,"utf8")
   console.log(data)
}
catch(err){
    console.log("error in reading")
}
}

async function AppendFile(content2){
    try{

        await fs.appendFile(filePath, content2, "utf8");
        console.log("Content appended :)");
    }
    catch(err){
        console.log("Error:");
    }

}
async function DeleteFile(){
    try{
        await fs.unlink(filePath);
        console.log("Content Deleted :)");
    }
    catch(err){
        console.log("Error:",err);
    }

}
async function Run() {
await CreateFile("hello in world of backend")
await ReadFile()
await AppendFile(" you should enjoy it")
await ReadFile();
//await DeleteFile()
}
Run()


