// اختبار كاتب القصص: يحاكي رد Claude المتدفق (SSE) دون مفتاح حقيقي، ويتحقق من الطلب والنتيجة
import { createRequire } from 'module'; const require = createRequire(process.env.PWROOT + '/'); const { chromium } = require('playwright');
const SP = process.env.SP;
const story = {
  title: 'رسالة البحّار', logline: 'طفلان يجدان زجاجة على الشاطئ فيها خريطة، فيكتشفان أن الكنز الحقيقي هو الصداقة.',
  scenes: [
    { name: 'المشهد ١: زجاجة على الرمل', set: 'beach', music: 'mystery', cast: ['sami', 'layla'], lines: [
      { char: 'layla', text: 'سامي! انظر هناك، شيء يلمع بين الأمواج!', emotion: 'surprised', action: 'point', shot: 'auto' },
      { char: 'sami', text: 'إنها زجاجة قديمة، وفي داخلها ورقة ملفوفة!', emotion: 'surprised', action: 'none', shot: 'close' },
      { char: 'layla', text: 'افتحها بحذر، ربما كتبها بحّار منذ زمن بعيد.', emotion: 'thinking', action: 'think', shot: 'auto' },
      { char: 'sami', text: 'إنها خريطة! وعليها نجمة عند صخرة الحوت.', emotion: 'happy', action: 'cheer', shot: 'dolly' } ] },
    { name: 'المشهد ٢: نصيحة الجد', set: 'majlis', music: 'warm', cast: ['abu_salem', 'sami', 'layla', 'ghost_id'], lines: [
      { char: 'abu_salem', text: 'صخرة الحوت؟ ذهبت إليها مع صديقي حين كنت في عمركما.', emotion: 'proud', action: 'talk', shot: 'auto' },
      { char: 'sami', text: 'وماذا وجدتما هناك يا جدي؟', emotion: 'surprised', action: 'none', shot: 'auto' },
      { char: 'abu_salem', text: 'وجدنا أن الطريق معاً أجمل من أي كنز.', emotion: 'happy', action: 'heart', shot: 'close' },
      { char: 'nobody', text: 'سطر يجب أن يُحذف', emotion: 'happy', action: 'none', shot: 'auto' } ] } ] };
const json = JSON.stringify(story);
const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
let sse = ev('message_start', { message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
sse += ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
for (let i = 0; i < json.length; i += 40) sse += ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: json.slice(i, i + 40) } });
sse += ev('content_block_stop', { index: 0 });
sse += ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 500 } });
sse += ev('message_stop', {});

const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,300)); });
let body, headers;
await p.route('https://api.anthropic.com/**', async (route) => {
  body = JSON.parse(route.request().postData()); headers = await route.request().allHeaders();
  await new Promise(r => setTimeout(r, 400));
  await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sse });
});
await p.addInitScript(() => localStorage.setItem('hakaya.settings', JSON.stringify({ claudeKey: 'sk-ant-test' })));
await p.goto(process.env.URL || 'http://localhost:5199/');
await p.waitForTimeout(4000);
await p.click('#btnAI');
await p.waitForTimeout(500);
await p.fill('.modal textarea', 'طفلان يجدان زجاجة فيها خريطة على الشاطئ');
await p.screenshot({ path: SP + '/ai1.png' });
await p.click('.modal .btn.primary');
await p.waitForTimeout(300);
if (await p.locator('.modal h2:has-text("تأكيد")').count()) await p.click('.modal .btn.primary');
await p.waitForTimeout(3500);
await p.screenshot({ path: SP + '/ai2.png' });
console.log('hdrs', Object.keys(headers).join(','), headers['authorization']?.slice(0,20), headers['x-api-key']);
console.log('req', body.model, body.max_tokens, JSON.stringify(body.output_config).slice(0, 160), body.fallbacks, body.stream);
console.log('cast enum size', body.output_config.format.schema.properties.scenes.items.properties.cast.items.enum.length);
const proj = await p.evaluate(() => JSON.parse(localStorage.getItem('hakaya.project')));
console.log('project', proj.title, proj.scenes.length, proj.scenes.map(s => s.set + ':' + s.music + ':' + s.cast.join(',') + ':' + s.lines.length).join(' | '));
console.log('title input', await p.inputValue('#projectTitle'));
await p.click('.modal .btn.primary'); // شاهد الفيلم
await p.waitForTimeout(6000);
await p.screenshot({ path: SP + '/ai3.png' });
await b.close();
