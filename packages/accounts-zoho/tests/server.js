// The OAuth callback is driven over real HTTP; only the calls to Zoho are stubbed.
import {Meteor} from 'meteor/meteor';
import {Random} from 'meteor/random';
import {OAuth} from 'meteor/oauth';
import {Accounts} from 'meteor/accounts-base';
import {ServiceConfiguration} from 'meteor/service-configuration';

const fetchModule = require('meteor/fetch');

// tests share the service configuration, so run them one at a time
let queue = Promise.resolve();
const addAsync = (name, fn) => Tinytest.addAsync(`accounts-zoho - ${name}`, (test, done) => {
	queue = queue.then(() => fn(test)).catch(error => test.exception(error)).then(() => done());
});

const config = {
	service: 'zoho',
	loginStyle: 'popup',
	clientId: 'test-client',
	secret: 'test-secret',
	authUrl: 'https://accounts.zoho.test/oauth/v2/auth',
	accessTokenUrl: 'https://accounts.zoho.test/oauth/v2/token',
	redirectUrl: '/_oauth/zoho',
};

const jwt = payload => `header.${Buffer.from(JSON.stringify(payload)).toString('base64')}.signature`;
const json = (body, status = 200) => ({status, json: async () => body});
const tokens = email => ({
	access_token: 'test-access',
	refresh_token: 'test-refresh',
	id_token: jwt({email, email_verified: true, first_name: 'First', last_name: 'Last', at_hash: 'hash', sub: 'subject'}),
	api_domain: 'https://api.zoho.test',
	token_type: 'Bearer',
	expires_in: 3600,
});

// Runs one callback request and returns what the server stored for the login method.
const callback = async (stub, {configured = true} = {}) => {
	await ServiceConfiguration.configurations.removeAsync({service: 'zoho'});
	if (configured) await ServiceConfiguration.configurations.insertAsync({...config});

	const realFetch = fetchModule.fetch;
	const calls = [];
	fetchModule.fetch = async (url, options) => {
		calls.push({url, options});
		return stub(url, options);
	};
	try {
		const credentialToken = Random.secret();
		const state = OAuth._generateState('popup', credentialToken);
		const params = new URLSearchParams({
			code: 'test-code', state, location: 'in', 'accounts-server': 'https://accounts.zoho.in',
		});
		const response = await realFetch(Meteor.absoluteUrl(`_oauth/zoho?${params}`));
		const page = await response.text();
		const details = JSON.parse(page.match(/<div id="config"[^>]*>(.*?)<\/div>/s)[1]);
		const secret = details.setCredentialToken ? details.credentialSecret : null;
		return {calls, credentialToken, secret, state, retrieve: () => OAuth._retrievePendingCredential(credentialToken, secret)};
	} finally {
		fetchModule.fetch = realFetch;
	}
};

const success = email => url => (url === config.accessTokenUrl ? json(tokens(email)) : json({data: [{accountId: 'account-1'}]}));

const expected = email => ({
	id: email,
	code: 'test-code',
	accessToken: 'test-access',
	idToken: tokens(email).id_token,
	apiDomain: 'https://api.zoho.test',
	tokenType: 'Bearer',
	email,
	verifiedEmail: true,
	firstName: 'First',
	lastName: 'Last',
	atHash: 'hash',
	location: 'in',
	accountsServer: 'https://accounts.zoho.in',
	accountId: 'account-1',
	sub: 'subject',
	refreshToken: 'test-refresh',
});

addAsync('exchanges the code and fetches the mail account', async test => {
	const {calls, state} = await callback(success('a@example.com'));
	test.equal(calls.map(c => c.url), [config.accessTokenUrl, 'https://mail.zoho.in/api/accounts']);
	test.equal(calls[0].options.method, 'post');
	test.equal(Object.fromEntries(calls[0].options.body), {
		code: 'test-code',
		client_id: 'test-client',
		client_secret: 'test-secret',
		redirect_uri: OAuth._redirectUri('zoho', config),
		state,
		grant_type: 'authorization_code',
	});
	test.equal(calls[1].options.headers.get('authorization'), 'Bearer test-access');
});

addAsync('logs in and stores the same services.zoho data', async test => {
	const email = `${Random.id()}@example.com`;
	const before = Date.now();
	const {credentialToken, secret} = await callback(success(email));
	const result = await Accounts._runLoginHandlers({connection: null}, {oauth: {credentialToken, credentialSecret: secret}});
	const user = await Meteor.users.findOneAsync(result.userId);
	const {expiresAt, ...zoho} = user.services.zoho;
	test.equal(zoho, expected(email));
	test.isTrue(expiresAt >= before + 3600000 && expiresAt <= Date.now() + 3600000);
});

addAsync('a failing mail account call does not fail the login', async test => {
	const {retrieve} = await callback(url => {
		if (url === config.accessTokenUrl) return json(tokens('b@example.com'));
		throw new Error('mail down');
	});
	const {serviceName, serviceData} = await retrieve();
	test.equal(serviceName, 'zoho');
	test.equal(serviceData.id, 'b@example.com');
	test.isFalse('accountId' in serviceData);
});

const stored = async stub => (await callback(stub)).retrieve();

addAsync('a Zoho error response becomes a Meteor.Error', async test => {
	const error = await stored(() => json({error: 'invalid_code'}, 400));
	test.instanceOf(error, Meteor.Error);
	test.equal([error.error, error.reason], [400, 'Failed to complete OAuth handshake with zoho. invalid_code']);
});

addAsync('a network failure on the token exchange is reported', async test => {
	const error = await stored(() => { throw new Error('boom'); });
	test.equal([error.error, error.reason], ['zoho-token-error', 'Zoho token exchange failed: boom']);
});

addAsync('an unreadable token response is reported', async test => {
	const error = await stored(() => ({status: 200, json: async () => { throw new Error('bad json'); }}));
	test.equal([error.error, error.reason], ['zoho-token-error', 'Failed to parse Zoho token response: bad json']);
});

addAsync('a token response without id_token fails the login', async test => {
	const error = await stored(url => (url === config.accessTokenUrl ? json({access_token: 'x'}) : json({})));
	test.instanceOf(error, Error);
	test.matches(error.message, /split/);
});

addAsync('a missing configuration stops the callback before Zoho is called', async test => {
	const {calls, retrieve} = await callback(success('c@example.com'), {configured: false});
	test.equal(calls, []);
	// OAuth rejects the request before reading it, so nothing is stored and the login ends as cancelled
	test.equal(await retrieve(), undefined);
});
