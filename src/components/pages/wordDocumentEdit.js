import {readPhoto} from './wordPhotoFields.js'

// Only retain values actually used by this document, never the entire employee card.
export function formSnapshot(item,form,formats,tables,employee,actions){
    const person=employee?{employeeId:employee.employeeId}:null
    if(person){
        for(const key of actions){
            if(Object.hasOwn(employee,key))person[key]=employee[key]
        }
    }
    const rows=Object.fromEntries(tables.map(t=>[t.id,t.rows.map(({input,selection})=>({input,selection}))]))
    const template={ID:item.ID,actions:item.actions,field_names:item.field_names,marks:item.marks}
    return {version:2,template,form,formats,rows,person}
}

export function releasePhotos(images){
    images.forEach(image=>URL.revokeObjectURL(image.src))
}

export async function savedPhotos(state,file){
    const images=new Map()
    try{
        for(const [slot,key] of state.photos.entries()){
            images.set(key,await readPhoto(await file('/photos/'+slot)))
        }
        return images
    }catch(error){
        releasePhotos(images)
        throw error
    }
}
