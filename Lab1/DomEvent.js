import EventEmiter from "node:events";
function createDomElement(){
const Emiter = new EventEmiter();
return {
addEventListener(eventType,Listener){
Emiter.on(eventType,Listener);
},

removeEventListener(eventType,Listener){
Emiter.off(eventType,Listener);
},
dispatchEvent(event){
event.target=this;
event.currentTarget=this;
Emiter.emit(event.eventType,event)
}
}
}
const button=createDomElement();
button.addEventListener(`save`,()=>{
    console.log("Admin is currently Active");
})
const button1=createDomElement();
button.addEventListener(`submit`,()=>{
    console.log("data submitted completed");
})
button.dispatchEvent({
    eventType:"save"
});

button.dispatchEvent({
    eventType:"submit"
});
button.dispatchEvent({
    eventType:"click",
    detail:"this is the click dispatcher"
})





