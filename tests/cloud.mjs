import {accounts} from '../services/players/accounts.mjs'
import {cloud} from '../services/players/cloud.mjs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const open=()=>accounts({file:':memory:',port:4080})
const first=open(),second=open()
try{
 const save=JSON.stringify({test:randomBytes(15).toString('hex'),xp:600,bays:['diesel']})
 const initial=await cloud(first.db,process.env,'verification')
 first.db.prepare('INSERT OR REPLACE INTO players VALUES(?,?,?,?,?,?,?)').run(1,'TestDriver',randomBytes(16),randomBytes(64),save,1,Date.now())
 first.db.prepare('INSERT OR REPLACE INTO rooms VALUES(?,?,?)').run('test',JSON.stringify({checkpoint:save}),null)
 await initial.flush()
 const other=await cloud(second.db,process.env,'verification')
 assert.equal(second.db.prepare('SELECT save FROM players').get().save,save)
 assert.equal(JSON.parse(second.db.prepare('SELECT data FROM rooms').get().data).checkpoint,save)
 first.db.prepare('UPDATE players SET version=2').run()
 await initial.flush()
 second.db.prepare('UPDATE players SET version=3').run()
 await assert.rejects(other.flush(),/Stale cloud writer/)
 const res=await fetch(process.env.SUPABASE_URL+'/rest/v1/shipauto_state?id=eq.verification',{headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY}})
 assert.equal(res.status,200)
 assert.equal((await res.json()).length,0)
 console.log('Supabase verification slot restored player and campaign. Stale writer and public read blocked.')
}finally{first.close();second.close()}
