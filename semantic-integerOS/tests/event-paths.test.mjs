import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesktopPaths, DesktopEvents} from '../assets/event-paths.js';
import {createExample} from '../apps/weaver-runtime.js';

test('a newly deployed page, a revised widget, and a native manifest resolve against the live registry', async () => {
    const registry = new Map();
    const manager = {
        async running(id) {
            assert.equal(id, 'integer-notebook');
            return {client: {
                useWidget: (page, widget, args) => ({page, widget, args}),
                invokePath: (name, args) => ({name, args})
            }};
        }
    };
    const paths = createDesktopPaths({}, registry, manager);
    const definition = createExample();
    const path = 'apps/integer-notebook/widgets/source';
    assert.ok(!paths.list().some(item => item.path === path));
    registry.set(definition.id, {id:definition.id, title:definition.title, definition});
    assert.deepEqual(await paths.invoke(path, {value:'Hello'}), {page:'main', widget:'source', args:{value:'Hello'}});
    definition.pages[0].widgets[0].id = 'renamed';
    await assert.rejects(paths.invoke(path), /Unknown event path/);
    assert.ok(paths.list().some(item => item.path.endsWith('/widgets/renamed')));
    registry.set(definition.id, {id:definition.id, title:'Example', eventPaths:{'records/count':{description:'Count records.'}}});
    const name = 'apps/integer-notebook/events/records/count';
    assert.deepEqual(await paths.invoke(name,{collection:'drafts'}), {name:'records/count',args:{collection:'drafts'}});
});

test('extensions appear, return live results, and unsubscribe independently across registrations', async () => {
    const events = new DesktopEvents();
    const paths = createDesktopPaths({events}, new Map(), {});
    const handler = ({n}) => String(BigInt(n) + 1n);
    const register = () => paths.register('counter/next','Increment an integer.',{n:'0'},handler);
    const path = 'extensions/counter/next';
    assert.throws(() => paths.register('invalid','Invalid.',{n:1n},handler), /JSON-compatible/);
    await assert.rejects(paths.invoke('desktop/apps',{n:1n}), /JSON-compatible/);
    const unregister = register();
    assert.throws(register, /already registered/);
    assert.equal(await paths.invoke(path, {n:'9007199254740993'}), '9007199254740994');
    assert.deepEqual(paths.list().find(item => item.path === path).example, {n:'0'});
    unregister();
    const removeAgain = register();
    unregister();
    assert.equal(await paths.invoke(path,{n:'5'}),'6');
    removeAgain();
    await assert.rejects(paths.invoke(path), /Unknown event path/);
    assert.equal(events.history().filter(item => item.type === 'paths:changed').length,4);
});

test('shell services preserve exact values, reject invalid arguments, and publish normal file notifications', async () => {
    const events = new DesktopEvents();
    const files = {save:async (name, content) => {
        assert.equal(content,'Hello');
        return name;
    }};
    const paths = createDesktopPaths({files,events}, new Map(), {});
    assert.equal(await paths.invoke('charset/encode',{text:'AA'}),'1152195');
    await assert.rejects(paths.invoke('charset/encode',[]), /JSON object/);
    const value = '18446744073709551615';
    const rendered = await paths.invoke('data/render',{family:'U64',target:'Container',value});
    assert.equal(rendered.text,value);
    assert.deepEqual(rendered.bytes,Array(8).fill(255));
    assert.equal(await paths.invoke('files/save',{name:'greeting.txt',content:'Hello'}),'greeting.txt');
    assert.equal((await paths.invoke('events/history'))[0].type,'files:changed');
    const event = {type:'sample:added',detail:{value:1}};
    await paths.invoke('events/emit',event);
    event.detail.value = 2;
    const stored = (await paths.invoke('events/history')).at(-1);
    assert.deepEqual(stored.detail,{value:1});
});
