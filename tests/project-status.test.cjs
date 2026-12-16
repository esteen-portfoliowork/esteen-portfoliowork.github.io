'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const s = require('../assets/js/project-status.js');
const { buildPortfolioStatus } = require('../framework-integration/generate-portfolio-status.cjs');
const NOW = Date.now();
const ago = h => new Date(NOW-h*3600000).toISOString();
const make = (tag = null) => {
    const type = tag ? 'RELEASE_TAG' : 'SCHEDULED';
    const x = {repository:s.REPOSITORY,runId:'123',runAttempt:'1',publicationId:'sample-123-1',
        commitSha:'a'.repeat(40),executionType:type,releaseTag:tag};
    const context = {...x,eventName:tag?'push':'schedule',ref:tag?'refs/tags/'+tag:'refs/heads/main',
        officialReportingEligible:true,publicationEligible:true,historicalRetentionEligible:true,
        publicationPolicy:{status:'ELIGIBLE'}};
    const manifest = {...x,schemaVersion:'1.0.0',complete:true,publicationEligible:true,
        reportingDataAvailable:true,readyForReportingValidation:true,status:'PASSED',
        suites:s.SUITES.map(suiteId=>({...x,suiteId,status:'PASSED',startedAt:ago(3),completedAt:ago(2),
            report:{available:true},standardizedReport:{ready:true}, error:'private'}))};
    return {context,manifest};
};
const payload = (tag=null) => { const {manifest,context}=make(tag);return buildPortfolioStatus(manifest,context,ago(1)); };
const workflow = {id:'123',attempt:'1',status:'completed',conclusion:'success',updated:NOW};
test('scheduled publication verified',()=>assert.equal(s.validatePublication(payload(),NOW).type,'SCHEDULED'));
test('release tag verified',()=>assert.equal(s.validatePublication(payload('v0.8.0'),NOW).tag,'v0.8.0'));
test('valid failed suite retained',()=>{const {manifest,context}=make();manifest.suites[0].status='FAILED';manifest.status='FAILED';assert.equal(s.validatePublication(buildPortfolioStatus(manifest,context,ago(1)),NOW).status,'FAILED');});
test('cancelled suite rejected',()=>{const {manifest,context}=make();manifest.suites[0].status='CANCELLED';assert.throws(()=>buildPortfolioStatus(manifest,context,ago(1)));});
test('non-official push rejected',()=>assert.throws(()=>s.validatePublication({...payload(),eventName:'push'},NOW)));
test('tag mismatch rejected',()=>assert.throws(()=>s.validatePublication({...payload('v0.8.0'),ref:'refs/heads/main'},NOW)));
test('unexpected repository rejected',()=>assert.throws(()=>s.validatePublication({...payload(),repository:'elsewhere/repo'},NOW)));
test('unready manifest rejected',()=>{const {manifest,context}=make();manifest.readyForReportingValidation=false;assert.throws(()=>buildPortfolioStatus(manifest,context,ago(1)));});
test('different suite identity rejected',()=>{const {manifest,context}=make();manifest.suites[0].runId='999';assert.throws(()=>buildPortfolioStatus(manifest,context,ago(1)));});
test('duplicate suite rejected',()=>{const p=payload();p.suites[1]=p.suites[0];assert.throws(()=>s.validatePublication(p,NOW));});
test('future timestamp rejected',()=>{const p=payload();p.preparedAt=ago(-1);assert.throws(()=>s.validatePublication(p,NOW));});
test('malformed calendar date rejected',()=>assert.throws(()=>s.timestamp('2025-02-30T01:00:00Z',NOW)));
test('stale data identified',()=>assert.match(s.assessPublication({...s.validatePublication(payload(),NOW),end:NOW-49*3600000},workflow,NOW).label,/Stale/));
test('newer run differs',()=>assert.match(s.assessPublication(s.validatePublication(payload(),NOW),{...workflow,id:'124'},NOW).label,/different/));
test('different attempt differs',()=>assert.match(s.assessPublication(s.validatePublication(payload(),NOW),{...workflow,attempt:'2'},NOW).label,/different/));
test('workflow unavailable means unverified currency',()=>assert.match(s.assessPublication(s.validatePublication(payload(),NOW),null,NOW).label,/unverified/));
test('matching completed workflow',()=>assert.equal(s.assessPublication(s.validatePublication(payload(),NOW),workflow,NOW).label,'Published: PASSED'));
test('running workflow not claimed complete',()=>assert.match(s.assessPublication(s.validatePublication(payload(),NOW),{...workflow,status:'in_progress'},NOW).label,/not complete/));
test('stable release verified',()=>assert.equal(s.validateRelease({tag_name:'v0.8.0',draft:false,prerelease:false,published_at:ago(8)},NOW).version,'v0.8.0'));
test('draft rejected',()=>assert.throws(()=>s.validateRelease({tag_name:'v0.8.0',draft:true,prerelease:false,published_at:ago(8)},NOW)));
test('valid workflow verified',()=>assert.equal(s.validateWorkflow({workflow_runs:[{id:123,run_attempt:1,repository:{full_name:s.REPOSITORY},path:'.github/workflows/official-reporting.yml',event:'schedule',status:'completed',conclusion:'success',updated_at:ago(1)}]},NOW).id,'123'));
test('empty workflow rejected',()=>assert.throws(()=>s.validateWorkflow({workflow_runs:[]},NOW)));
test('HTTP failure handled',async()=>assert.rejects(s.fetchJson('https://example.invalid',async()=>({ok:false,status:403})),/403/));
test('producer only exports allowlisted suite fields',()=>assert.deepEqual(Object.keys(payload().suites[0]),['suiteId','status','startedAt','completedAt']));
test('independent network failures render safe unavailable state',async()=>{
    const elements=new Map();const doc={getElementById(id){if(!elements.has(id))elements.set(id,{dataset:{}});return elements.get(id);}};
    await s.loadStatus(doc,async()=>{throw new Error('offline');});
    assert.equal(elements.get('release-version').textContent,'Unavailable');
    assert.equal(elements.get('workflow-status').textContent,'Unavailable');
    assert.equal(elements.get('publication-status').textContent,'Unavailable');
    assert.equal(elements.get('publication-link').hidden,true);
    assert.equal(elements.get('status-refresh').disabled,false);
});
test('one source failure preserves other successful source',async()=>{
    const elements=new Map();const doc={getElementById(id){if(!elements.has(id))elements.set(id,{dataset:{}});return elements.get(id);}};
    await s.loadStatus(doc,async url=>{if(url===s.SOURCES.release)return {ok:true,json:async()=>({tag_name:'v0.8.0',draft:false,prerelease:false,published_at:ago(5)})};throw new Error('offline');});
    assert.equal(elements.get('release-version').textContent,'v0.8.0');
    assert.equal(elements.get('publication-status').textContent,'Unavailable');
});
