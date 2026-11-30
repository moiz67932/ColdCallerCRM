import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {NextRequest, NextResponse} from 'next/server';
import {z} from 'zod';

function route() {
  const attempt = {id:'ended-call', status:'completed', endedAt:new Date(), telnyxCallControlId:'original'};
  const modules: Record<string, unknown> = {
    'next/server':{NextResponse}, zod:{z},
    '@/lib/api-auth':{requireApiAuth:async()=>null},
    '@/lib/http':{jsonError:(error:string,status:number)=>NextResponse.json({error},{status}),formatUnknownError:String},
    '@/lib/logger':{},
    '@/lib/workstation-db':{prisma:{callAttempt:{findUnique:async()=>attempt,update:()=>{throw Error('Historical call mutated');}}}},
    '@/lib/telnyx/call-flow':{}, '@/lib/telnyx/lifecycle':{},
    '@/lib/dialer/orchestration':{}, '@/lib/supabase-admin':{},
  };
  const code=ts.transpileModule(readFileSync('app/api/calls/[id]/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const exports: Record<string, unknown> = {};
  new Function('require','exports',code)((name:string)=>{assert(name in modules,name);return modules[name];},exports);
  const patch=exports.PATCH as (request:NextRequest, context:{params:Promise<{id:string}>})=>Promise<Response>;
  return (body:object)=>patch(new NextRequest('https://fixture.invalid/api/calls/ended-call',{method:'PATCH',body:JSON.stringify(body)}),{params:Promise.resolve({id:'ended-call'})});
}
test('hangup after provider hangup succeeds without changing the completed result', async()=>{
  const response=await route()({status:'canceled'});
  assert.equal(response.status,200);
  const body=await response.json(); assert.equal(body.alreadyEnded,true); assert.equal(body.attempt.status,'completed');
});
test('late identity and lifecycle rewrites still fail on historical calls', async()=>{
  for(const body of [{status:'connected'},{telnyxIds:{callControlId:'new'}},{status:'canceled',telnyxIds:{callControlId:'new'}}]) {
    assert.equal((await route()(body)).status,409);
  }
});
