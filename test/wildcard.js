'use strict';
const t = require('tap');
const {transformSync} = require('@babel/core');
const plugin = require('..');

const wildcard = ['html', {name: 'css', encapsulation: 'style'}];
const source = 'html`<div>  hello  </div>`;';

function output(code, modules) {
	return transformSync(code, {
		babelrc: false,
		configFile: false,
		plugins: [[plugin, {
			modules,
			htmlMinifier: {collapseWhitespace: true, minifyCSS: true}
		}]]
	}).code;
}

t.test('wildcard imports preserve bindings and aliases', t => {
	for (const prefix of [
		'import {html} from "wrapper";',
		'import {html} from "./wrapper";',
		'const {html} = require("wrapper");',
		'const {html} = require("./wrapper");'
	]) {
		t.match(output(prefix + source, {'*': wildcard}), '<div>hello</div>', prefix);
	}

	t.match(output('import {html as view} from "wrapper"; view`<div>  hello  </div>`;', {'*': wildcard}), '<div>hello</div>');
	t.match(output('import * as tags from "./wrapper"; tags.html`<div>  hello  </div>`;', {'*': wildcard}), '<div>hello</div>');
	t.match(output('import * as tags from "./wrapper"; tags.css`div { color: red; }`;', {'*': wildcard}), 'div{color:red}');
	t.match(output('const tags = require("./wrapper"); tags.css`div { color: red; }`;', {'*': wildcard}), 'div{color:red}');
	t.end();
});

t.test('wildcard local and global tags are explicitly opt-in', t => {
	for (const prefix of ['', 'const html = value => value;', 'function html(value) { return value; }']) {
		t.match(output(prefix + source, {'*': wildcard}), '<div>hello</div>');
		t.match(output(prefix + source, {}), '<div>  hello  </div>');
	}

	t.match(output('function render(html) { return html`<div>  hello  </div>`; }', {'*': wildcard}), '<div>hello</div>');
	t.match(output('css`div { color: red; }`;', {'*': wildcard}), 'div{color:red}');
	t.match(output('other`<div>  hello  </div>`;', {'*': wildcard}), '<div>  hello  </div>');
	t.match(output('html()`<div>  hello  </div>`;', {'*': wildcard}), '<div>  hello  </div>');
	t.end();
});

t.test('exact module configuration takes precedence including exclusions', t => {
	for (const prefix of ['import {html} from "wrapper";', 'const {html} = require("wrapper");']) {
		t.match(output(prefix + source, {'*': wildcard, wrapper: []}), '<div>  hello  </div>');
	}

	t.match(output('import {html} from "wrapper";' + source, {'*': wildcard, wrapper: [{name: 'html', type: 'factory'}]}), '<div>  hello  </div>');
	t.match(output('import {other as html} from "wrapper";' + source, {'*': wildcard}), '<div>  hello  </div>');
	t.match(output('const {other: html} = require("wrapper");' + source, {'*': wildcard}), '<div>  hello  </div>');
	t.match(output('import html from "wrapper";' + source, {'*': wildcard}), '<div>  hello  </div>');
	t.match(output('import html from "wrapper";' + source, {'*': [null]}), '<div>hello</div>');
	t.match(output('import {html} from "./wrapper";' + source, {'*': wildcard, './wrapper': []}), '<div>  hello  </div>');
	t.match(output('import {html} from "wrapper"; function render(html) { return html`<div>  hello  </div>`; }', {wrapper: ['html']}), '<div>  hello  </div>');
	t.end();
});
