import js from '@eslint/js';
import globals from 'globals';
import prettierConfig from 'eslint-config-prettier';

export default [
	js.configs.recommended,
	prettierConfig,
	{
		files: ['**/*.js'],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'commonjs',
			globals: { ...globals.node, ...globals.jest },
		},
		rules: {
			'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
			indent: ['error', 'tab'],
			// Excuse comments let unfinished code pass review: finish it, or open an issue and link it instead
			'no-warning-comments': ['error', {
				location: 'anywhere',
				terms: [
					'todo', 'fixme', 'xxx', 'for now', 'temporary', 'temporarily', 'placeholder', 'stopgap',
					'quick fix', 'quick hack', 'hack', 'hacky', 'kludge', 'band-aid', 'good enough',
					'not implemented', 'not yet implemented',
				],
			}],
		},
	},
	{ ignores: ['node_modules/**', 'site/**', 'coverage/**'] },
];
