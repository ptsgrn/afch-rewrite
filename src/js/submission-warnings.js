// <nowiki>
( function ( AFCH, $, mw ) {
	/**
	 * Loads warnings about the submission
	 *
	 * @param {Object} options Warning context and unmark callback
	 * @param {AFCH.Page} options.page
	 * @param {AFCH.Submission} options.submission
	 * @param {AFCH.Views} options.views
	 * @param {Function} options.onUnmark
	 * @return {jQuery}
	 */
	AFCH.getSubmissionWarnings = function ( { page: afchPage, submission: afchSubmission, views: afchViews, onUnmark } ) {
		const deferred = $.Deferred(),
			warnings = [];

		/**
		 * Adds a warning
		 *
		 * @param {string} message
		 * @param {string|boolean} actionMessage set to false to hide action link
		 * @param {Function|string} onAction function to call on success, or URL to browse to
		 */
		function addWarning( message, actionMessage, onAction ) {
			let $action,
				$warning = $( '<div>' )
					.addClass( 'afch-warning' )
					.text( message );

			if ( actionMessage !== false ) {
				$action = $( '<a>' )
					.addClass( 'link' )
					.text( '(' + ( actionMessage || 'แก้ไขหน้า' ) + ')' )
					.appendTo( $warning );

				if ( typeof onAction === 'function' ) {
					$action.on( 'click', onAction );
				} else {
					$action
						.attr( 'target', '_blank' )
						.attr( 'href', onAction || mw.util.getUrl( AFCH.consts.pagename, { action: 'edit' } ) );
				}
			}

			warnings.push( $warning );
		}

		function checkReferences() {
			const deferred = $.Deferred();

			afchPage.getText( false ).done( ( text ) => {
				const refBeginRe = /<\s*ref.*?\s*>/ig,
					// If the ref is closed already, we don't want it
					// (returning true keeps the item, false removes it)
					refBeginMatches = $.grep( text.match( refBeginRe ) || [], ( ref ) => ref.indexOf( '/>', ref.length - 2 ) === -1 ),
					refEndRe = /<\/\s*ref\s*>/ig,
					refEndMatches = text.match( refEndRe ) || [],

					reflistRe = /({{(ref(erence)?(\s|-)?list|listaref|refs|footnote|reference|referencias|รายการอ้างอิง)(?:{{[^{}]*}}|[^}{])*}})|(<\s*references\s*\/?>)/ig,
					hasReflist = reflistRe.test( text ),

					// This isn't as good as a tokenizer, and believes that <ref> foo </b> is
					// completely correct... but it's a good intermediate level solution.
					malformedRefs = text.match( /<\s*ref\s*[^/]*>?<\s*[^/]*\s*ref\s*>/ig ) || [];

				// Uneven (/unclosed) <ref> and </ref> tags
				if ( refBeginMatches.length !== refEndMatches.length ) {
					addWarning( 'ฉบับร่างนี้มี <ref>' +
						( refBeginMatches.length > refEndMatches.length ? 'ที่ไม่ได้ปิด' : 'ที่ไม่สมดุล' ) );
				}

				// <ref>1<ref> instead of <ref>1</ref> detection
				if ( malformedRefs.length ) {
					addWarning( 'ฉบับร่างมีการใช้ <ref> ที่ไม่ถูกต้อง', 'ดูรายละเอียด', function () {
						const $warningDiv = $( this ).parent();
						const $malformedRefWrapper = $( '<div>' )
							.addClass( 'malformed-refs' )
							.appendTo( $warningDiv );

						// Show the relevant code snippets
						$.each( malformedRefs, ( _, ref ) => {
							$( '<div>' )
								.addClass( 'code-wrapper' )
								.append( $( '<pre>' ).text( ref ) )
								.appendTo( $malformedRefWrapper );
						} );

						// Now change the "View details" link to behave as a normal toggle for .malformed-refs
						AFCH.makeToggle( '.malformed-refs-toggle', '.malformed-refs', 'ดูรายละเอียด', 'ซ่อนรายละเอียด' );

						return false;
					} );
				}

				// <ref> after {{reflist}}
				if ( hasReflist ) {
					if ( refBeginRe.test( text.substring( reflistRe.lastIndex ) ) ) {
						addWarning( 'มีการใช้แท็ก <ref> ที่ไม่ได้อยู่ก่อนรายการอ้างอิง คุณอาจไม่เห็นรายการอ้างอิงทั้งหมด' );
					}
				}

				// <ref> without {{reflist}}
				if ( refBeginMatches.length && !hasReflist ) {
					addWarning( 'ฉบับร่างมีการใช้แท็ก <ref> แต่ไม่มีการใช้รายการอ้างอิง คุณอาจไม่เห็นรายการอ้างอิงทั้งหมด' );
				}

				deferred.resolve();
			} );

			return deferred;
		}

		function checkDeletionLog() {
			const deferred = $.Deferred();

			// Don't show deletion notices for "sandbox" to avoid useless
			// information when reviewing user sandboxes and the like
			// if ( [ 'sandbox', 'ทดลองเขียน', 'กระบะทราย' ].shortTitle.toLowerCase() === -1 ) {
			if ( [ 'sandbox', 'ทดลองเขียน', 'กระบะทราย' ].indexOf( afchSubmission.shortTitle.toLowerCase() ) !== -1 ) {
				deferred.resolve();
				return deferred;
			}

			AFCH.api.get( {
				action: 'query',
				list: 'logevents',
				leprop: 'user|timestamp|comment',
				leaction: 'delete/delete',
				letype: 'delete',
				lelimit: 10,
				letitle: afchSubmission.shortTitle
			} ).done( ( data ) => {
				const rawDeletions = data.query.logevents;

				if ( !rawDeletions.length ) {
					deferred.resolve();
					return;
				}

				addWarning( 'หน้า "' + afchSubmission.shortTitle + '" ได้ถูกลบ ' + ( rawDeletions.length === 10 ? 'มากกว่า' : '' ) + rawDeletions.length +
					' ครั้ง' + ( rawDeletions.length > 1 ? 's' : '' ), 'ดูปูมการลบ', function () {
					const $toggleLink = $( this ).addClass( 'deletion-log-toggle' ),
						$warningDiv = $toggleLink.parent(),
						deletions = [];

					$.each( rawDeletions, ( _, deletion ) => {
						deletions.push( {
							timestamp: deletion.timestamp,
							relativeTimestamp: AFCH.relativeTimeSince( deletion.timestamp ),
							deletor: deletion.user,
							deletorLink: mw.util.getUrl( 'ผู้ใช้:' + deletion.user ),
							reason: AFCH.convertWikilinksToHTML( deletion.comment )
						} );
					} );

					$( afchViews.renderView( 'warning-deletions-table', { deletions: deletions } ) )
						.addClass( 'deletion-log' )
						.appendTo( $warningDiv );

					// ...and now convert the link into a toggle which simply hides/shows the div
					AFCH.makeToggle( '.deletion-log-toggle', '.deletion-log', '(ดูปูมการลบ)', '(ซ่อนปูมการลบ)' );

					return false;
				} );

				deferred.resolve();

			} );

			return deferred;
		}

		function checkReviewState() {
			let reviewer, isOwnReview;

			if ( afchSubmission.isUnderReview ) {
				isOwnReview = afchSubmission.params.reviewer === AFCH.consts.user;

				if ( isOwnReview ) {
					reviewer = 'คุณ';
				} else {
					reviewer = afchSubmission.params.reviewer || 'ใครบางคน';
				}

				addWarning( reviewer + ( afchSubmission.params.reviewts ?
					'ได้เริ่มทำการตรวจฉบับร่างนี้แล้วเมื่อ ' + AFCH.relativeTimeSince( afchSubmission.params.reviewts ) :
					'ได้ตรวจฉบับร่างนี้ไปแล้ว' ),
				isOwnReview ? 'เลิกทำเครื่องหมายว่ากำลังตรวจ' : 'ดูประวัติหน้า',
				isOwnReview ? () => {
					onUnmark();
				} : mw.util.getUrl( AFCH.consts.pagename, { action: 'history' } ) );
			}
		}

		function checkLongComments() {
			const deferred = $.Deferred();

			afchPage.getText( false ).done( ( rawText ) => {
				const
					// Simulate cleanUp first so that we don't warn about HTML
					// comments that the script will remove anyway in the future
					text = ( new AFCH.Text( rawText ) ).cleanUp( true ),
					longCommentRegex = /(?:<![ \r\n\t]*--)([^-]|[\r\n]|-[^-]){30,}(?:--[ \r\n\t]*>)?/g,
					longCommentMatches = text.match( longCommentRegex ) || [],
					numberOfComments = longCommentMatches.length;

				if ( numberOfComments ) {
					addWarning( 'หน้านี้มีคอมเมนต์ HTML ' +
						' ที่ยาวกว่า 30 ตัวอักษร', 'ดูคอมเมนต์', function () {
						const $toggleLink = $( this ).addClass( 'long-comment-toggle' ),
							$warningDiv = $toggleLink.parent(),
							$commentsWrapper = $( '<div>' )
								.addClass( 'long-comments' )
								.appendTo( $warningDiv );

						// Show the relevant code snippets
						$.each( longCommentMatches, ( _, comment ) => {
							$( '<div>' )
								.addClass( 'code-wrapper' )
								.append( $( '<pre>' ).text( $.trim( comment ) ) )
								.appendTo( $commentsWrapper );
						} );

						// Now change the "View comment" link to behave as a normal toggle for .long-comments
						AFCH.makeToggle( '.long-comment-toggle', '.long-comments',
							'(ดูคอมเมนต์)', '(ซ่อนคอมเมนต์)' );

						return false;
					} );
				}

				deferred.resolve();
			} );

			return deferred;
		}

		// THWIKI - not used: the copyvio data comes from PageTriage, which is only on enwiki
		// eslint-disable-next-line no-unused-vars
		function checkForCopyvio() {
			return AFCH.api.get( {
				action: 'pagetriagelist',
				page_id: mw.config.get( 'wgArticleId' )
			} ).then( ( json ) => {
				const triageInfo = json.pagetriagelist.pages[ 0 ];
				if ( triageInfo && Number( triageInfo.copyvio ) === mw.config.get( 'wgCurRevisionId' ) ) {
					addWarning(
						'This submission may contain copyright violations',
						'CopyPatrol',
						'https://copypatrol.wmcloud.org/en?filter=all&searchCriteria=page_exact&searchText=' + encodeURIComponent( afchPage.rawTitle ) + '&drafts=1&revision=' + mw.config.get( 'wgCurRevisionId' ), '_blank'
					);
				}
			} );
		}

		function checkForBlocks() {
			return afchSubmission.getSubmitter().then( ( creator ) => checkIfUserIsBlocked( creator ).then( ( blockData ) => {
				if ( blockData !== null ) {
					let date = 'infinity';
					if ( blockData.expiry !== 'infinity' ) {
						const data = new Date( blockData.expiry );
						const monthNames = [ 'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม' ];
						date = data.getUTCDate() + ' ' + monthNames[ data.getUTCMonth() ] + ' ' + ( data.getUTCFullYear() + 543 ) + ' ' + data.getUTCHours() + ':' + data.getUTCMinutes() + ' UTC';
					}
					const warning = creator + 'ซึ่งเป็นผู้ส่งฉบับร่างถูกบล็อกโดย ' + blockData.by + ( date === 'infinity' ? ' โดยไม่มีกำหนดปลดบล็อก' : ' จนถึง ' + date ) + ' เนื่องจาก: ' + blockData.reason;
					addWarning( warning );
				}
			} ) );
		}

		$.when(
			checkReferences(),
			checkDeletionLog(),
			checkReviewState(),
			checkLongComments(),
			// checkForCopyvio(),
			checkForBlocks()
		).then( () => {
			deferred.resolve( warnings );
		} );

		return deferred;
	};

	function checkIfUserIsBlocked( userName ) {
		return AFCH.api.get( {
			action: 'query',
			list: 'blocks',
			bkusers: userName
		} ).then( ( data ) => {
			const blocks = data.query.blocks;
			let blockData = null;
			const currentTime = new Date().toISOString();

			for ( let i = 0; i < blocks.length; i++ ) {
				if ( blocks[ i ].expiry === 'infinity' || blocks[ i ].expiry > currentTime ) {
					blockData = blocks[ i ];
					break;
				}
			}

			return blockData;
		} ).catch( ( err ) => {
			console.log( 'abort ' + err );
			return null;
		} );
	}
}( AFCH, jQuery, mediaWiki ) );
// </nowiki>
