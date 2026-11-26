// Example scene: a to-do list app (Playwright's public TodoMVC demo), no sign-in needed.
//   bash ../../scripts/run.sh narration.json todo-demo.mp4 demo.mjs
// Steps: card -> speak(line) -> act. Each speak() waits for the previous line, so actions run while the voice explains them.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../scripts/demo-kit.mjs');
const { startDemo } = await import(kit);
const URL = process.argv[2] || 'https://demo.playwright.dev/todomvc/';

const demo = await startDemo({ url: URL });
const { page, wait, speak, click, moveTo, typeSlow } = demo;
const input = page.getByPlaceholder('What needs to be done?');
const item = (text) => page.locator('.todo-list li', { hasText: text });

async function add(text) {
    await click(input);
    await typeSlow(input, text, 70);
    await input.press('Enter');
    await wait(500);
}

await demo.card('A simple to-do list', 'Example demo', [
    'Add tasks in one line',
    'Tick them off when done',
    'Filter and clear finished tasks'
]);
await speak('intro');
await demo.untilSpoken(900);
await demo.hideCard();

await speak('add');
await add('Buy groceries');
await add('Call the bank');
await add('Book the dentist');
await wait(800);

await speak('done');
await click(item('Call the bank').locator('.toggle'));
await wait(1500);

await speak('active');
await click(page.getByRole('link', { name: 'Active' }));
await wait(2000);

await speak('clear');
await click(page.getByRole('link', { name: 'All' }));
await wait(900);
await click(page.getByRole('button', { name: 'Clear completed' }));
await wait(1500);
await moveTo(page.locator('.todo-count'));
await wait(1500);
await demo.untilSpoken(500);

await demo.card('That is it', 'Example demo', [
    'Type a task and press Enter',
    'Tick it when it is done',
    'Clear completed keeps the list short'
]);
await speak('outro');
console.log(JSON.stringify(await demo.finish()));
