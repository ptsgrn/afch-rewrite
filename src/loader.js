// <nowiki>
/**
 * THWIKI - Loads AFCH from user pages. Upstream is loaded by ResourceLoader as a gadget, but
 * thwiki has no such gadget, so this does the job of the MediaWiki:Gadgets-definition entry
 * documented in README.md. Keep the dependencies and the file order in sync with it.
 *
 * scripts/deploy.js replaces "MediaWiki:Gadget-" with the base page name.
 */
( function () {
	// User and Draft namespaces
	if ( [ 2, 118 ].indexOf( mw.config.get( 'wgNamespaceNumber' ) ) === -1 ) {
		return;
	}

	const baseUrl = mw.config.get( 'wgServer' ) + mw.config.get( 'wgScript' ) + '?action=raw&ctype=',
		dependencies = [
			'mediawiki.api', 'mediawiki.util', 'mediawiki.user', 'mediawiki.Title', 'mediawiki.Uri',
			'mediawiki.storage', 'jquery.chosen', 'jquery.spinner', 'jquery.ui'
		],
		files = [
			'', '-hogan', '-core', '-page', '-api-actions', '-core-utils', '-wikitext-utils',
			'-preferences', '-submission', '-mos-order-position-finder', '-submission-text',
			'-submission-warnings', '-submission-actions', '-submission-forms', '-submission-panel'
		];

	function notifyError() {
		mw.notify( 'ไม่สามารถโหลด AFCH ได้', { title: 'ข้อผิดพลาด AFCH' } );
	}

	mw.loader.load( baseUrl + 'text/css&title=MediaWiki:Gadget-afchelper.css', 'text/css' );
	mw.loader.using( dependencies ).then( () => {
		files.forEach( ( file ) => {
			const script = document.createElement( 'script' );
			script.src = baseUrl + 'text/javascript&title=MediaWiki:Gadget-afchelper' + file + '.js';
			// Download in parallel, but execute in order
			script.async = false;
			script.onerror = notifyError;
			document.head.appendChild( script );
		} );
	}, notifyError );
}() );
// </nowiki>
