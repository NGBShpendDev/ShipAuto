import {Vector3 as V,Quaternion,MathUtils} from 'three'

// Solve the vehicle-local targets in world space. This keeps a shoulder, hinge and grip in
// the same coordinate system even on a slope or under suspension travel.
function aim(bone,from,to){
  const q=bone.parent.getWorldQuaternion(new Quaternion())
  const delta=new Quaternion().setFromUnitVectors(from.normalize(),to.normalize())
  bone.quaternion.premultiply(q.clone().invert().multiply(delta).multiply(q))
  bone.updateWorldMatrix(true,false)
}

export function arms(figure){
  return [-1,1].map(s=>{
    const find=key=>figure.getObjectByName(key+(s<0?'_l':'_r'))
    const upper=find('upperarm'),fore=find('lowerarm'),hand=find('hand'),middle=find('middle_01')
    const index=find('index_01'),pinky=find('pinky_01')
    const pos=o=>o.getWorldPosition(new V())
    // Solve the remaining seat slide before either hand is pinned. A wide
    // open leaf needs a weight shift even at full elbow extension.
    function lean(car,rim,weight){
      const a=pos(upper),b=pos(fore),c=pos(hand)
      const span=a.distanceTo(b)+b.distanceTo(c)+c.distanceTo(pos(middle))-.014
      const delta=rim.clone().sub(car.worldToLocal(a))
      const horizontal=Math.sqrt(Math.max(0,span*span-delta.y*delta.y))
      delta.y=0
      const correction=MathUtils.clamp(delta.length()-horizontal,0,.68)
      figure.position.addScaledVector(delta.normalize(),weight*correction)
    }
    function reach(car,{rim,wrist,elbow,tangent},weight){
      if(weight<=0)return
      const world=v=>car.localToWorld(v.clone())
      const joints=[upper,fore,hand]
      const base=weight<1?joints.map(j=>j.quaternion.clone()):null
      const a=pos(upper),b=pos(fore),c=pos(hand),palm=pos(middle).distanceTo(c)
      const target=world(rim)
      const rest=world(wrist).sub(target).setLength(palm).add(target)
      // Keep the wrist close to the continuation of the forearm, especially
      // as the top hand passes twelve o'clock.
      if(tangent)rest.lerp(world(elbow),.19).sub(target).setLength(palm).add(target)
      const len=a.distanceTo(b),radius=b.distanceTo(c)
      // At full lock, pivot about the knuckle before extending the elbow.
      const far=len+radius-.0001
      if(rest.distanceTo(a)>far){
        const towards=a.clone().sub(target).setLength(palm).add(target)
        let lo=0,hi=1
        for(let i=0;i<10;i++){
          const mid=(lo+hi)/2
          if(rest.clone().lerp(towards,mid).sub(target).setLength(palm).add(target).distanceTo(a)>far)lo=mid
          else hi=mid
        }
        rest.lerp(towards,hi).sub(target).setLength(palm).add(target)
      }
      const axis=rest.clone().sub(a).normalize()
      const d=MathUtils.clamp(rest.distanceTo(a),Math.abs(len-radius)+.0001,far)
      const x=(len*len-radius*radius+d*d)/(2*d)
      const pole=world(elbow).sub(a)
      pole.addScaledVector(axis,-pole.dot(axis)).setLength(Math.sqrt(Math.max(0,len*len-x*x)))
      const bend=a.clone().addScaledVector(axis,x).add(pole)
      aim(upper,b.sub(a),bend.clone().sub(a))
      aim(fore,pos(hand).sub(bend),rest.sub(bend))
      const grip=pos(hand)
      aim(hand,pos(middle).sub(grip),target.sub(grip))
      // Roll around the palm axis, keeping the index above the little
      // finger along the rotating rim without displacing the contact.
      if(tangent){
        const axis=pos(middle).sub(grip).normalize()
        const across=pos(index).sub(pos(pinky)).projectOnPlane(axis).normalize()
        const along=tangent.applyQuaternion(car.getWorldQuaternion(new Quaternion())).projectOnPlane(axis).normalize()
        const roll=Math.atan2(axis.dot(across.clone().cross(along)),across.dot(along))
        const local=axis.applyQuaternion(hand.getWorldQuaternion(new Quaternion()).invert())
        hand.rotateOnAxis(local,roll)
      }
      if(base)joints.forEach((j,i)=>j.quaternion.slerp(base[i],1-weight))
    }
    return {lean,reach}
  })
}
