import {Meteor} from 'meteor/meteor';
import {OAuth} from 'meteor/oauth';
import {ServiceConfiguration} from 'meteor/service-configuration';

// Stub the config lookup and the popup, then look at what the client would open.
const login = (serviceConfig, options) => {
	const {configurations} = ServiceConfiguration;
	const {findOne} = configurations;
	const {launchLogin} = OAuth;
	const result = {};
	configurations.findOne = () => serviceConfig;
	OAuth.launchLogin = details => { result.details = details; };
	try {
		Meteor.loginWithZoho(options, error => { result.error = error; });
	} finally {
		configurations.findOne = findOne;
		OAuth.launchLogin = launchLogin;
	}
	return result;
};

Tinytest.add('accounts-zoho - client opens the configured authorization URL', test => {
	const {details} = login({
		service: 'zoho', loginStyle: 'popup', clientId: 'test-client', authUrl: 'https://accounts.zoho.test/auth', redirectUrl: '_oauth/zoho',
	}, {scope: ['ZohoMail.messages.ALL']});
	test.equal(details.loginService, 'zoho');
	test.equal(details.loginStyle, 'popup');
	const url = new URL(details.loginUrl);
	test.equal(url.origin + url.pathname, 'https://accounts.zoho.test/auth');
	test.equal(url.searchParams.get('client_id'), 'test-client');
	test.equal(url.searchParams.get('scope'), 'email profile ZohoMail.accounts.read ZohoMail.messages.ALL');
	test.equal(url.searchParams.get('redirect_uri'), Meteor.absoluteUrl('_oauth/zoho'));
	test.equal(url.searchParams.get('access_type'), 'offline');
});

Tinytest.add('accounts-zoho - client reports a missing configuration', test => {
	const {details, error} = login(undefined, {});
	test.isFalse(details);
	test.instanceOf(error, ServiceConfiguration.ConfigError);
});
