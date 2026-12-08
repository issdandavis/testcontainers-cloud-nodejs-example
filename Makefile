.PHONY: install test test-contract test-integration audit

install:
	npm ci --engine-strict

test: install
	npm run test

test-contract: install
	npm run test:contract

test-integration: install
	npm run test:integration

audit: install
	npm run audit:prod
	npm run audit:all-high
