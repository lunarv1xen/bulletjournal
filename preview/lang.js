document.documentElement.lang=L.locale
for(const node of document.querySelectorAll('title,nav,button,span,section')){
  for(const attr of node.attributes){
    if(attr.value.startsWith('{{'))attr.value=L[attr.value.slice(2,-2)]
  }
  for(const child of node.childNodes){
    if(child.nodeType===3)child.data=child.data.replace(/\{\{(\w+)\}\}/g,(_,key)=>L[key])
  }
}
