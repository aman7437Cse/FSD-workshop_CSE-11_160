console.log("this is starting point of code");
process.nextTick(()=>{
    console.log("this is process.nextTick operation");
});
setTimeout(()=>{
    console.log("this is first time out operation");
},5000);
setImmediate(()=>{
    console.log("this is set immidiate operation");
})


setTimeout(()=>{
    console.log("this is sec time out operation");
},3000);

new Promise((resolve,reject)=>{
    let success=true;
    if(success)
        resolve("Data loaded successfully");
    else 
        reject("Data loading failed");
}).then((message)=>{
console.log(message);
}).catch((message)=>{
    console.log(message);
});
console.log("this is end point of my code")




