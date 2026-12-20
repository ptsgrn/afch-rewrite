// <nowiki>
/* eslint-disable no-useless-escape -- the iScript cleanup code is kept close to its source */
( function ( AFCH, $, mw ) {
	if ( typeof inUnitTestEnvironment === 'undefined' ) {
		if ( mw.config.get( 'wgArticleId' ) === 0 ||
			mw.config.get( 'wgPageContentModel' ) !== 'wikitext' ) {
			return;
		}
	}

	/**
	 * Represents text of an AfC submission
	 *
	 * @param {string} text
	 */
	AFCH.Text = function ( text ) {
		this.text = text;
	};

	AFCH.Text.prototype.get = function () {
		return this.text;
	};

	AFCH.Text.prototype.set = function ( string ) {
		this.text = string;
		return this.text;
	};

	AFCH.Text.prototype.prepend = function ( string ) {
		this.text = string + this.text;
		return this.text;
	};

	AFCH.Text.prototype.append = function ( string ) {
		this.text += string;
		return this.text;
	};

	AFCH.Text.prototype.cleanUp = function ( isAccept ) {
		let text = this.text;
		const commentsToRemove = [
			'Please don\'t change anything and press save',
			'Carry on from here, and delete this comment.',
			'Please leave this line alone!',
			'Just press the "Save page" button below without changing anything! Doing so will submit your article submission for review. ' +
				'Once you have saved this page you will find a new yellow \'Review waiting\' box at the bottom of your submission page. ' +
				'If you have submitted your page previously,(?: either)? the old pink \'Submission declined\' template or the old grey ' +
				'\'Draft\' template will still appear at the top of your submission page, but you should ignore (them|it). Again, please ' +
				'don\'t change anything in this text box. Just press the "Save page" button below.'
		];

		if ( isAccept ) {
			// Remove {{Draft categories}}
			text = text.replace( /\{\{(?:Draft categories|Draftcat|หมวดหมู่ฉบับร่าง|หมวดหมู่ของฉบับร่าง)\s*\|((?:\s*\[\[:?(หมวดหมู่|Category):[ \S]+?\]\]\s*)*)\s*\}\}/gi, '$1' );

			// Remove {{Draft article}} (and {{Draft}}).
			// Not removed if the |text= parameter is present, which could contain
			// arbitrary wikitext and therefore makes the end of the template harder
			// to detect
			text = text.replace( /\{\{Draft(?!\|\s*text\s*=)(?: article(?!\|\s*text\s*=)(?:\|(?:subject=)?[^|]+)?|\|(?:subject=)?[^|]+)?\}\}/gi, '' );
			text = text.replace( /\{\{ฉบับร่าง(?!\|\s*text\s*=)(?:บทความ(?!\|\s*text\s*=)(?:\|(?:subject=)?[^\|]+)?|\|(?:subject=)?[^\|]+)?\}\}/gi, '' );
			text = text.replace( /\{\{บทความ(?:ฉบับร่าง(?!\|\s*text\s*=)(?:\|(?:subject=)?[^\|]+)?|\|(?:subject=)?[^\|]+)?\}\}/gi, '' );

			// Uncomment cats and templates
			text = text.replace( /\[\[:(Category|หมวดหมู่):/gi, '[[หมวดหมู่:' );
			text = text.replace( /\{\{(tl|tlx|tlg)\|(.*?)\}\}/ig, '{{$2}}' );

			const templatesToRemove = [
				'AfC postpone G13',
				'Draft topics',
				'AfC topic',
				'Drafts moved from mainspace',
				'Promising draft',
				'บทความฉบับร่าง',
				'ฉบับร่างบทความ'
			];

			templatesToRemove.forEach( ( template ) => {
				text = text.replace( new RegExp( '\\{\\{' + template + '\\s*\\|?(.*?)\\}\\}\\n?', 'gi' ), '' );
			} );

			// Add to the list of comments to remove
			commentsToRemove.push(
				'Enter template purpose and instructions here.',
				'Enter the content and\\/or code of the template here.',
				'EDIT BELOW THIS LINE',
				'Metadata: see \\[\\[Wikipedia:Persondata\\]\\].',
				'See http://en.wikipedia.org/wiki/Wikipedia:Footnotes on how to create references using\\<ref\\>\\<\\/ref\\> tags, these references will then appear here automatically',
				'(After listing your sources please cite them using inline citations and place them after the information they cite.|Inline citations added to your article will automatically display here.) ' +
					'(Please see|See) ((https?://)?en.wikipedia.org/wiki/(Wikipedia|WP):REFB|\\[\\[Wikipedia:REFB\\]\\]) for instructions on how to add citations.',
				'Important, do not remove this line before (template|article) has been created.',
				'Important, do not remove anything above this line before (template|article) has been created.',
				'Do not remove this line!'
			);

			// thank to iScript cleanup module
			text = this.convertExternalLinksToWikilinks( text );
			text = toomuchVowels( text );
			text = reFormat( text );
			text = policyFix( text );
			text = fixSpelling( text );
		} else {
			// We want to disable categories, except categories inside of the template {{Draft categories}}, by adding a colon to the beginning of the wikilink.
			// Replace {{Draft categories}} with a placeholder.
			const protectedDraftCategories = [];
			text = text.replace( /\{\{(?:Draft categories|Draftcat|หมวดหมู่ฉบับร่าง|หมวดหมู่ของฉบับร่าง)(?=[\s|}])[\s\S]*?\}\}(?:\r?\n)?/gi, ( match ) => {
				const hasTrailingNewline = /\r?\n$/.test( match ),
					hasInternalNewline = /\r?\n/.test( hasTrailingNewline ? match.slice( 0, -1 ) : match ),
					hasCategoryWithSpaces = /\[\[:?(?:Category|หมวดหมู่):[^\]\r\n]*\s+[^\]\r\n]*\]\]/i.test( match );

				if ( !( hasTrailingNewline || hasInternalNewline || hasCategoryWithSpaces ) ) {
					return match;
				}

				const placeholder = '__AFCH_DRAFT_CATS_' + protectedDraftCategories.length + '__';
				protectedDraftCategories.push( match );
				return placeholder;
			} );
			// Disable categories by adding a colon to the beginning of the wikilink.
			text = text.replace( /\[\[(Category|หมวดหมู่):/gi, '[[:หมวดหมู่:' );
			// Replace the placeholder with the original wikicode.
			protectedDraftCategories.forEach( ( draftCategories, index ) => {
				text = text.replace( '__AFCH_DRAFT_CATS_' + index + '__', draftCategories );
			} );
		}

		// Remove empty section at the end (caused by "Resubmit" button on "declined" template)
		// Section may have categories after it - keep them there
		text = AFCH.removeEmptySectionAtEnd( text );
		text = text.replace( /\n+==.+?==((?:\[\[:?(Category|หมวดหมู่):.+?\]\]|\s+)*)$/, '$1' );

		// Assemble a master regexp and remove all now-unneeded comments (commentsToRemove)
		const commentRegex = new RegExp( '<!-{2,}\\s*(' + commentsToRemove.join( '|' ) + ')\\s*-{2,}>', 'gi' );
		text = text.replace( commentRegex, '' );

		// Remove initial request artifact
		text = text.replace( /== Request review at \[\[WP:AFC\]\] ==/gi, '' );

		// Remove sandbox templates
		text = text.replace( /\{\{(userspacedraft|userspace draft|user sandbox|Please leave this line alone \(sandbox heading\))(?:\{\{[^{}]*\}\}|[^}{])*\}\}/ig, '' );
		text = text.replace( /\{\{(กระบะทรายผู้ใช้|กรุณาอย่าแก้ไขบรรทัดนี้ \(ส่วนหัวหน้าทดลองเขียน\))(?:\{\{[^{}]*\}\}|[^}{])*\}\}/ig, '' );

		// Remove html comments (<!--) that surround categories
		text = text.replace( /<!--\s*((\[\[:{0,1}((Category|หมวดหมู่):.*?)\]\]\s*)+)-->/gi, '$1' );

		// Remove spaces/commas between <ref> tags
		text = text.replace( /\s*(<\/\s*ref\s*>)\s*[,]*\s*(<\s*ref\s*(name\s*=|group\s*=)*\s*[^/]*>)[ \t]*$/gim, '$1$2' );

		// Remove whitespace before <ref> tags
		text = text.replace( /[ \t]*(<\s*ref\s*(name\s*=|group\s*=)*\s*.*[^/]+>)[ \t]*$/gim, '$1' );

		// Move punctuation before <ref> tags
		text = text.replace( /\s*((<\s*ref\s*(name\s*=|group\s*=)*\s*.*[/]{1}>)|(<\s*ref\s*(name\s*=|group\s*=)*\s*[^/]*>(?:<[^<>]*>|[^><])*<\/\s*ref\s*>))[ \t]*([.!?,;:])+$/gim, '$6$1' );

		// Replace {{http://example.com/foo}} with "* http://example.com/foo" (common newbie error)
		text = text.replace( /\n\{\{(http[s]?|ftp[s]?|irc|gopher|telnet):\/\/(.*?)\}\}/gi, '\n* $1://$3' );

		/**
		 * Fix the spelling.
		 * Taken from iScript modules.
		 *
		 * @author iScript authors
		 * @param {string} text text to fix
		 * @return {string} fixed text
		 */
		function fixSpelling( text ) {
			// Spellings
			if ( text.indexOf( 'nofixbot' ) !== -1 ) { // do not run if nofixbot
				text = text
					.replace( /ไบท์(?!\]\])/g, 'ไบต์' ) // Ordering is intended
					.replace( /เยอรมันนี/g, 'เยอรมนี' )
					.replace( /\sกฏ/g, ' กฎ' )
					.replace( /\sเกมส์/g, ' เกม' )
					.replace( /ก๊กกะ|กิกะ(?=ไบต์|บิ)/g, 'จิกะ' )
					.replace( /กฏหมาย/g, 'กฎหมาย' )
					.replace( /กรกฏาคม/g, 'กรกฎาคม' )
					.replace( /กระทั้ง/g, 'กระทั่ง' )
					.replace( /กราฟฟิค|กราฟฟิก/g, 'กราฟิก' )
					.replace( /กษัตรย์/g, 'กษัตริย์' )
					.replace( /กิติมศักดิ์/g, 'กิตติมศักดิ์' )
					.replace( /ขาดดุลย์/g, 'ขาดดุล' )
					.replace( /คริสต(ศตวรรษ|ศักราช|ศาสนา)/g, 'คริสต์$1' )
					.replace( /คริสต์กาล/g, 'คริสตกาล' )
					.replace( /คริสต์เตียน/g, 'คริสเตียน' )
					.replace( /คริสมาส|คริสมาสต์/g, 'คริสต์มาส' )
					.replace( /คลีนิก/g, 'คลินิก' )
					.replace( /คำนวน/g, 'คำนวณ' )
					.replace( /เคเบิ้ล/g, 'เคเบิล' )
					.replace( /โครงการณ์/g, 'โครงการ' )
					.replace( /งบดุลย์/g, 'งบดุล' )
					.replace( /จักรสาน/g, 'จักสาน' )
					.replace( /ซอฟท์แวร์/g, 'ซอฟต์แวร์' )
					.replace( /ซีรี่ส์|ซีรีย์|ซีรี่ย์/g, 'ซีรีส์' )
					.replace( /เซ็นติ/g, 'เซนติ' )
					.replace( /เซอร์เวอร์/g, 'เซิร์ฟเวอร์' )
					.replace( /ฑูต/g, 'ทูต' )
					.replace( /ดอท ?คอม|ด็อท ?คอม|ด็อต ?คอม/g, 'ดอตคอม' )
					.replace( /ดอท ?เน็ท|ดอต ?เน็ท|ด็อต ?เน็ต|ด็อท ?เน็ต|ดอท ?เน็ต|ดอท?เนท/g, 'ดอตเน็ต' )
					.replace( /ถ่วงดุลย์/g, 'ถ่วงดุล' )
					.replace( /ทรงทอดพระเนตร/g, 'ทอดพระเนตร' )
					.replace( /ทรงบรรทม/g, 'บรรทม' )
					.replace( /ทรงประชวร/g, 'ประชวร' )
					.replace( /ทรงเป็นพระ/g, 'เป็นพระ' )
					.replace( /ทรงผนวช/g, 'ผนวช' )
					.replace( /ทรงมีพระ/g, 'มีพระ' )
					.replace( /ทรงสวรรคต/g, 'สวรรค' )
					.replace( /ทรงเสด็จ/g, 'เสด็จ' )
					.replace( /(?!วัด)ทรงเสวย/g, 'เสวย' )
					.replace( /ทะเลสาป(?!สีเลือด)/g, 'ทะเลสาบ' )
					.replace( /เทมเพลท/g, 'เทมเพลต' )
					.replace( /ธุระกิจ/g, 'ธุรกิจ' )
					.replace( /นิวยอร์ค/g, 'นิวยอร์ก' )
					.replace( /โน๊ต/g, 'โน้ต' )
					.replace( /บรรได/g, 'บันได' )
					.replace( /บรรเทิง(?!จิตร)/g, 'บันเทิง' ) // See: ประสิทธิ์ ศิริบรรเทิง and กรรณิการ์ บรรเทิงจิตร
					.replace( /บราวเซอร์|เบราเซอร์/g, 'เบราว์เซอร์' )
					.replace( /บล็อค|บล๊อค|บล๊อก/g, 'บล็อก' )
					.replace( /เบรค/g, 'เบรก' )
					.replace( /ปฎิ/g, 'ปฏิ' )
					.replace( /ปฏิกริยา|ปฎิกริยา/g, 'ปฏิกิริยา' )
					.replace( /ปรากฎ/g, 'ปรากฏ' )
					.replace( /ปราถนา/g, 'ปรารถนา' )
					.replace( /ปีรามิด|ปิระมิด/g, 'พีระมิด' )
					.replace( /โปรเจ็?คท์|โปรเจ็?คต์|โปรเจ็?ค/g, 'โปรเจกต์' )
					.replace( /โปรโตคอล/g, 'โพรโทคอล' )
					.replace( /ผลลัพท์/g, 'ผลลัพธ์' )
					.replace( /ผูกพันธ์/g, 'ผูกพัน' )
					.replace( /ฝรั่งเศษ/g, 'ฝรั่งเศส' )
					.replace( /ฟังก์ชั่น/g, 'ฟังก์ชัน' )
					.replace( /ภาพยนต์/g, 'ภาพยนตร์' )
					.replace( /มิวสิค(?!\u0E31)/g, 'มิวสิก' )
					.replace( /ไมโครซอฟต์/g, 'ไมโครซอฟท์' )
					.replace( /รถยนตร์/g, 'รถยนต์' )
					.replace( /ร็อค(?!แม)/g, 'ร็อก' ) // ignore ร็อคแมน
					.replace( /ฤา/g, 'ฤๅ' )
					.replace( /ล็อค/g, 'ล็อก' )
					.replace( /ลอส แองเจลิส|ลอส แองเจลลิส|ลอส แองเจลีส|ลอสแองเจลิส|ลอสแองเจลีส|ลอสแองเจลลิส|ลอสแองเจอลิส|ลอสแองเจอลีส|ลอสแอนเจลลิส/g, 'ลอสแอนเจลิส' )
					.replace( /ลายเซ็นต์/g, 'ลายเซ็น' )
					.replace( /ลิงค์|ลิ้งค์|ลิ๊งค์|ลิ้งก์|ลิ๊งก์/g, 'ลิงก์' )
					.replace( /เวคเตอร์/g, 'เวกเตอร์' )
					.replace( /เวทย์มนตร์|เวทย์มนต์|เวทมนต์/g, 'เวทมนตร์' )
					.replace( /เวบไซท์|เวบไซต์|เวบไซท์|เว็บไซท์|เว็บไซต(?!\u0E4C)/g, 'เว็บไซต์' )
					.replace( /เวอร์ชั่น/g, 'เวอร์ชัน' )
					.replace( /เวิล์ด/g, 'เวิลด์' )
					.replace( /ศรีษะ/g, 'ศีรษะ' )
					.replace( /สคริปท์|สครปต์/g, 'สคริปต์' )
					.replace( /สเตชั่น/g, 'สเตชัน' )
					.replace( /สมดุลย์/g, 'สมดุล' )
					.replace( /สวดมน(?!\u0E21|\u0E15)|สวดมนตร์/g, 'สวดมนต์' )
					.replace( /สวรรณคต/g, 'สวรรคต' )
					.replace( /สังเกตุ/g, 'สังเกต' )
					.replace( /อโดบี/g, 'อะโดบี' )
					.replace( /อนิเม(?!\u0E30|ช|ท|ต)|อานิเมะ|อะนิเมะ/g, 'อนิเมะ' )
					// .replace(/อนิเม(?!ช|ท|ต)|อานิเมะ|อะนิเม(?!\u0E30|\u0E47|ช|ท|ต|เ|แ)/g, "อะนิเมะ")
					.replace( /อนุญาติ/g, 'อนุญาต' )
					.replace( /อลูมิเนียม/g, 'อะลูมิเนียม' )
					.replace( /ออบเจ็ค|ออปเจ็ค|ออปเจค/g, 'อ็อบเจกต์' )
					.replace( /อัพเด็ต|อัพเดต|อัพเดท|อัปเด็ต/g, 'อัปเดต' )
					.replace( /อัพโหลด/g, 'อัปโหลด' )
					.replace( /อินเตอเน็ต|อินเตอร์เน็ต|อินเตอร์เนต|อินเทอร์เนต/g, 'อินเทอร์เน็ต' )
					.replace( /อิเล็กโทรนิกส์/g, 'อิเล็กทรอนิกส์' )
					.replace( /อิสระภาพ/g, 'อิสรภาพ' )
					.replace( /เอ็กซ์/g, 'เอกซ์' )
					.replace( /เอ็นจิ้น|เอ็นจิน|เอนจิ้น/g, 'เอนจิน' )
					.replace( /เอล์ฟ/, 'เอลฟ์' )
					.replace( /เอาท์พุต|เอาท์พุท/g, 'เอาต์พุต' )
					.replace( /แอปพลิเคชั่น|แอพพลิเคชั่น|แอพพลิเคชัน|แอพพลิคเคชัน/g, 'แอปพลิเคชัน' )

					// Exceptions cases handling
					.replace( /คริสต์มาส วิไลโรจน์/g, 'คริสมาส วิไลโรจน์' )
					.replace( /สมาคมเนชั่นแนล จีโอกราฟิก/g, 'สมาคมเนชั่นแนล จีโอกราฟฟิก' )
					.replace( /(อีเอ็มไอ|เบเกอรี่)มิวสิก/g, '$1มิวสิค' )
					.replace( /สตรีลิงก์/g, 'สตรีลิงค์' )
					.replace( /นกหัสดีลิงก์/g, 'นกหัสดีลิงค์' )
					.replace( /โปรเจกต์วัน/g, 'โปรเจควัน' )
					.replace( /ร โปรเจกต์/g, 'ร โปรเจ็คต์' ) // ดิ โอฬาร โปรเจ็คต์
					.replace( /สารอัปเดต/g, 'สารอัพเดท' ); // นิตรสารอัพเดท

				// .replace(/เอ็กซเรย์/g, "เอกซเรย์")
			}
			return text;
		}

		/**
		 * Fixing some common mistakes in the text
		 * Taken from iScript modules.
		 *
		 * @author iScript authors
		 * @param {string} text text to fix
		 * @return {string} fixed text
		 */
		function policyFix( text ) {
			text = text
			/* policyFix */
				.replace( /(>|\n|\[|^)(image|file):/ig, '$1ไฟล์:' )
				.replace( /(>|\n|\[|^)ภาพ:/ig, '$1ไฟล์:' )
				.replace( /== *(แหล่งอ้างอิง|หนังสืออ้างอิง|เอกสารอ้างอิง|ข้อมูลอ้างอิง|แหล่งข้อมูลอ้างอิง|อ้างอิงจาก) *==/ig, '== อ้างอิง ==' )
				.replace( /== *(เพิ่มเติม|ดูเพิ่มเติม|ดูเพื่มเติม|ดูเพิ่มที่|อ่านเพิ่ม|อ่านเพิ่มเติม|หัวข้อที่เกี่ยวข้อง|หัวข้ออื่นที่เกี่ยวข้อง|ลิงก์ที่เกี่ยวข้อง) *==/ig, '== ดูเพิ่ม ==' )
				.replace( /== *(เว็บไซต์|เว็บไซต์ภายนอก|เว็บไซต์อื่น|เว็บไซต์ที่เกี่ยวข้อง|ข้อมูลภายนอก|โยงภายนอก|เว็บลิงก์ภายนอก|ลิงก์ภายนอก|ลิงค์ภายนอก|ลิ้งค์ภายนอก|ดูลิงก์ภายนอก|แหล่งข้อมูลภายนอก|แหล่งข้อมูลเพิ่มเติม|แหล่งข้อมูลที่เกี่ยวข้อง|แหล่งข้อข้อมูลอื่น) *==/ig, '== แหล่งข้อมูลอื่น ==' )
				.replace( /== *(Link\s?ภายนอก|link\s?ภายนอก|ลิงก์ข้างนอก|ลิงก์ที่เกี่ยวข้อง|ลิงก์ข้อมูลเพิ่มเติม|เว็บแหล่งข้อมูลอื่น|เชื่อมแหล่งข้อมูลอื่น|เชื่อมโยงลิงก์อื่น|ลิงก์นอก) *==/ig, '== แหล่งข้อมูลอื่น ==' )
				.replace( /== *(ประวัติความเป็นมา|ประวัติส่วนตัว|ความเป็นมา|ชีวประวัติ) *==/ig, '$1ประวัติ ==' )
				.replace( /\[\[category:/ig, '[[หมวดหมู่:' )
				.replace( /\[\[template:/ig, '[[แม่แบบ:' )
				.replace( /\n{0,}{{โครง(?!-?ส่วน|การพี่น้อง)(.*?)}} ?((?:\n*?\[\[หมวดหมู่:.*?\]\])*)/g, '$2\n\n{{โครง$1}}' ); // Move stub below categories // was only detecting in NS:0

			return text;
		}

		/**
		 * Fix some unnecessary exeed vowels in Thai in text
		 * Taken from iScript modules.
		 *
		 * @author iScript authors
		 * @param {string} text text to fix
		 * @return {string} fixed text
		 */
		function toomuchVowels( text ) {
			// Fix double Thai vowels
			// # สระหน้า           เ|แ|โ|ใ|ไ
			// # สระหลัง           ะ|า|ๅ
			// # อำ คือ             ำ
			// # สระบน             ั|ิ|ี|ึ|ื|ํ
			// # สระล่าง            ุ|ู|ฺ
			// # ไม้ไต่คู้             ็
			// # วรรณยุกต์          ่|้|๊|๋
			// # ทัณฑฆาต          ์
			// # ไปยาลน้อย        ฯ
			// # ไม้ยมก           ๆ
			// text = text.replace(/(แ|โ|ใ|ไ|ะ|า|ๅ|ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็|่|้|๊|๋|์){2,}/g, "$1") //remove dup

			text = text
				.replace( /ํา/g, 'ำ' ) // Nikhahit (nikkhahit) + Sara Aa -> Saram Am
				.replace( /เเ/g, 'แ' ) // Sara E + Sara E -> Sara Ae
				.replace( /(เ|แ|โ|ใ|ไ)(ะ|า|ๅ|ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็|่|้|๊|๋|์)/g, '$1' ) // สระหน้า
				.replace( /(ะ|า|ๅ)(ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็|่|้|๊|๋|์)/g, '$1' ) // สระหลัง
				.replace( /(ำ)(ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็|่|้|๊|๋|์)/g, '$1' ) // สระอำ
				.replace( /(ั|ิ|ี|ึ|ื|ํ)( ะ|า|ๅ|ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็)/g, '$1' ) // สระบน
				.replace( /(ุ|ู|ฺ)( ะ|า|ๅ|ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็)/g, '$1' ) // สระล่าง
				.replace( /(็)( ะ|า|ๅ|ำ|ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็)/g, '$1' ) // ไม้ไต่คู้
				.replace( /(่|้|๊|๋)(ั|ิ|ี|ึ|ื|ํ|ุ|ู|ฺ|็|่|้|๊|๋|์)/g, '$1' ) // วรรณยุกต์

				.replace( /\u0E48\u0E48/g, '\u0E48' ) // Mai Ek
				.replace( /\u0E49\u0E49/g, '\u0E49' ) // Mai Tho
				.replace( /\u0E4A\u0E4A/g, '\u0E4A' ) // Mai Tri
				.replace( /\u0E4B\u0E4B/g, '\u0E4B' ) // Mai Chattawa
				.replace( /์์/g, '์' ); // ทัณฑฆาต

			return text;
		}

		/**
		 * Reformatting various text style
		 * Taken from iScript modules.
		 *
		 * @author iScript authors
		 * @param {string} text text to fix
		 * @return {string} fixed text
		 */
		function reFormat( text ) {
			/* reformat - header */
			text = text
				.replace( /\n(={1,5}) ?''' ?(.*) ?''' ?(={1,5})/gm, '\n$1 $2 $3' ) // == '''หัวข้อ''' == -> == หัวข้อ ==
				.replace( /^= ?([^=].*?) ?=/gm, '== $1 ==' ) // = หัวข้อ =  -> == หัวข้อ ==
				.replace( /^(={1,5}) *(.*?) ?(={1,5}) *$/gm, '$1 $2 $3' ); // ==หัวข้อ== -> == หัวข้อ ==

			/* reformat - parentheses */
			// Add exception for RTL languages. Example:ps:ماينامار(برما)
			let rtlLangPrefix = [ 'ar', 'arc', 'ckb', 'dv', 'fa', 'ha', 'he', 'khw', 'ks', 'ps', 'sd', 'ur', 'yi' ]; // https://meta.wikimedia.org/wiki/Template:List_of_language_names_ordered_by_code
			let matches = text.match( new RegExp( '\\[\\[(?:' + rtlLangPrefix.join( '|' ) + ')\\:.*?\\]\\]', 'ig' ) );
			text = text
				.replace( /(.(?!( f\()).[^\s\[\]\(\_\#\/\{\"\f])\(/g, '$1$2 (' ) // Ignore f(x) case from f (x)
				.replace( /(.*?)\)([^\s\]\)\|\.\_\#\/\}\"\,\<\"])/g, '$1) $2' )
				.replace( /(.*?)\]\]\(/g, '$1]] (' ); // Allow spacing for link scenario such as [[Link]](Hello World!)

			if ( matches ) {
				for ( let i in matches ) {
					// duplicate of above
					let rtlEdgeCase = matches[ i ]
						.replace( /(.(?!( f\()).[^\s\[\]\(\_\#\/\{\"\f])\(/g, '$1$2 (' ) // Ignore f(x) case from f (x)
						.replace( /(.*?)\)([^\s\]\)\|\.\_\#\/\}\"\,\<\"])/g, '$1) $2' )
						.replace( /(.*?)\]\]\(/g, '$1]] (' ); // Allow spacing for link scenario such as [[Link]](Hello World!)

					// now fix the error
					text = text.replace( rtlEdgeCase, matches[ i ] );
				}
			}

			/* reformat - others */
			text = text
				.replace( new RegExp( '\\[\\[(' + mw.config.get( 'wgPageName' ).replace( /_/g, ' ' ) + ')\\]\\]', 'g' ), '\'\'\'$1\'\'\'' ) // Basic replace [[wgPageName]] to '''wgPageName'''
				.replace( /\[\[หมวดหมู่: {1,}(.*?)\]\]/g, '[[หมวดหมู่:$1]]' ) // [[หมวดหมู่: xxx]] -> [[หมวดหมู่:xxx]] (เว้นกี่ช่องก็ได้)
				.replace( /{{แม่แบบ:(.*?)}}/g, '{{$1}}' ) // {{แม่แบบ:xxx}} -> {{xxx}}
				.replace( /(พ|ค)\.? ?ศ. ?(\d{1,4})/g, '$1.ศ. $2' ) // Fix Year Formatting
				.replace( /^([\*#]+) {0,}/gm, '$1 ' ) // *xxx -> * xxx (ul) and #xxx -> # xxx (ol)
				.replace( /<\/(.*?) {1,}>/g, '</$1>' ) // Fix tag spacing, </xxx > -> </xxx>
				.replace( /<ref(.*?)> ?({{.*? icon}}) ?(.*?) ?<\/ref>/g, '<ref$1>$3 $2</ref>' ); // Fix lang icons: Move from front to back // แก้ <ref...> {{...}} [...] </ref> -> <ref...>[...] {{...}}</ref> // Case Study: //th.wikipedia.org/w/index.php?title=เหตุการณ์แผ่นดินไหวในมณฑลเสฉวน_พ.ศ._2551&diff=1161797&oldid=1152067

			// Remove signatures on article pages if not uncyclopedia
			text = text.replace( /-{0,2} ?\[\[ผู้ใช้:.*/g, '' );

			// Fix Template Parameters Layout: Move | from back to front (using Top to Bottom approach)
			text = text.replace( / *\|(?!-) *\r?\n *([^=\*<|{}]*?) ?=(?!=) *([^\|={}]*?)/gm, '\n| $1 = $2' ); // รวมแก้สองอย่างโดยการตรวจย้ายบนไปล่างแทน
			// text = text.replace(/({{.*)(?!})\| *\r/g,"$1");                                   //แก้ {{... | -> {{...
			// text = text.replace(/(\n) *([^|{}]*?) ?= *([^|{}]*?)\| *\r/g,"$1| $2 = $3");      //แก้ ... | -> | ...

			// TODO: Need comments for code below for maintenance reasons: Hard to debug
			text = text.replace( /\n *\|(?!-) *([^={}\*].*?) ?= *([^<={}]*?) \| ?( *}} *\r?\n| *\r?\n *}} *\r?\n)/g, '\n| $1 = $2\n}}\n' ); // รุ่นใหม่ แค่จับขึ้นบรรทัดใหม่
			// text = text.replace(/(\n) *([^\|{}].*?) ?= *([^|{}]*?)(}}\r\n|\r\n *}})/g,"$1| $2 = $3\n}}");//แก้ ... -> | ...

			// Fix Template Parameters Layout: Add extra space in betweens
			text = text.replace( /\r?\n *\|(?!-) *([^=\|\?'"{}]*?) ?= *([^=]*?) */g, '\n| $1 = $2' );

			// Fix Template: Remove extra | if exist at the end
			text = text.replace( /\n *\|(?!-) *([^=\|'"{}]*?)=([^=\|]*?) ?\r?\n?\| ?\r?\n?\}\}(?!\})/g, '\n| $1 = $2\n}}' ); // | abc = 123 | }} -> | abc = 123 }}

			return text;
		}

		this.text = text;
		this.removeExcessNewlines();

		return this.text;
	};

	/**
	 * Convert http://-style links to other wikipages to wikicode syntax
	 *
	 * @param {string} text
	 * @return {string}
	 */
	AFCH.Text.prototype.convertExternalLinksToWikilinks = function ( text ) {
		const linkRegex = /\[{1,2}(?:https?:)?\/\/(?:en.wikipedia.org\/wiki|enwp.org)\/([^\s|\][]+)(?:\s|\|)?((?:\[\[[^[\]]*\]\]|[^\][])*)\]{1,2}/ig;
		let linkMatch = linkRegex.exec( text ),
			title, displayTitle, newLink;

		while ( linkMatch ) {
			title = decodeURI( linkMatch[ 1 ] ).replace( /_/g, ' ' );
			displayTitle = decodeURI( linkMatch[ 2 ] ).replace( /_/g, ' ' );

			// Don't include the displayTitle if it is equal to the title
			if ( displayTitle && title !== displayTitle ) {
				newLink = '[[' + title + '|' + displayTitle + ']]';
			} else {
				newLink = '[[' + title + ']]';
			}

			text = text.replace( linkMatch[ 0 ], newLink );
			linkMatch = linkRegex.exec( text );
		}

		return text;
	};

	AFCH.Text.prototype.removeExcessNewlines = function () {
		// Replace 3+ newlines with just two
		this.text = this.text.replace( /(?:[\t ]*(?:\r?\n|\r)){3,}/ig, '\n\n' );
		// Remove all whitespace at the top of the article
		this.text = this.text.replace( /^\s*/, '' );
	};

	AFCH.Text.prototype.getAfcComments = function () {
		return this.text.match( /\{\{\s*afc comment[\s\S]+?\((?:UTC|\+07)\)\}\}/gi );
	};

	AFCH.Text.prototype.removeAfcTemplates = function () {
		// FIXME: Awful regex to remove the old submission templates
		// This is bad. It works for most cases but has a hellish time
		// with some double nested templates or faux nested templates (for
		// example "{{hi|{ foo}}" -- note the extra bracket). Ideally Parsoid
		// would just return the raw template text as well (currently
		// working on a patch for that, actually).
		this.text = this.text.replace( new RegExp( '\\{\\{\\s*afc submission\\s*(?:\\||[^{{}}]*|{{.*?}})*?\\}\\}' +
			// Also remove the AFCH-generated warning message, since if necessary the script will add it again
			'( <!-- กรุณาอย่าลบบรรทัดนี้! -->)?', 'gi' ), '' );

		this.text = AFCH.removeTemplates( this.text, [ 'afc comment' ] );

		// Remove horizontal rules that were added by AFCH after the comments
		this.text = this.text.replace( /^----+$/gm, '' );

		// Remove excess newlines created by AfC templates
		this.removeExcessNewlines();

		return this.text;
	};

	/**
	 * Removes old submission templates/comments and then adds new ones
	 * specified by `new`
	 *
	 * @param {string} newCode
	 * @return {string}
	 */
	AFCH.Text.prototype.updateAfcTemplates = function ( newCode ) {
		this.removeAfcTemplates();
		return this.addWikitextToSection( newCode, 'top' );
	};

	AFCH.Text.prototype.updateCategories = function ( categories ) {
		const categoryRegex = /\[\[:?(?:Category|หมวดหมู่):.*?\s*\]\]/i;
		const newCategoryCode = categories
			.map( ( category ) => $.trim( category ) )
			.filter( ( category ) => category )
			.map( ( category ) => '[[หมวดหมู่:' + category + ']]' )
			.join( '\n' );
		let match = categoryRegex.exec( this.text );

		while ( match ) {
			this.text = this.text.replace( match[ 0 ], '' );
			match = categoryRegex.exec( this.text );
		}

		if ( newCategoryCode ) {
			this.addWikitextToSection( newCategoryCode, 'categories' );
		}
		return this.text;
	};

	/**
	 * Insert wikitext in MOS order.
	 *
	 * @param {string} insertWikitext
	 * @param {string} insertSection
	 * @return {string} Updated wikitext
	 */
	AFCH.Text.prototype.addWikitextToSection = function ( insertWikitext, insertSection ) {
		this.text = ( new AFCH.MOSOrderPositionFinder() ).insertAtSection( this.text, insertWikitext, insertSection );
		return this.text;
	};

	// Comments and literal tags, whose contents are not real wikitext
	const literalSource = '<!--[\\s\\S]*?(?:-->|$)|<(nowiki|pre|source|syntaxhighlight)\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>|<(?:nowiki|pre|source|syntaxhighlight)\\b[^>]*\\/\\s*>';

	AFCH.Text.prototype.getActiveWikitext = function () {
		return this.text.replace( new RegExp( literalSource, 'gi' ), '' );
	};

	// Matches {{DEFAULTSORT:key}} (and the {{DEFAULTSORT|key}} form, plus its aliases)
	const defaultSortRegex = /\{\{\s*DEFAULT(?:SORT|SORTKEY|CATEGORYSORT)\s*[:|]\s*([^{}|]*?)\s*(?:\|[^{}]*)?\}\}/i;

	/**
	 * @return {string} Sort key of the first {{DEFAULTSORT}} outside comments and literal tags, or "" if none
	 */
	AFCH.Text.prototype.getDefaultSort = function () {
		const match = this.getActiveWikitext().match( defaultSortRegex );
		return match ? match[ 1 ] : '';
	};

	/**
	 * Remove every {{DEFAULTSORT}} outside comments and literal tags.
	 *
	 * @return {string} Updated wikitext
	 */
	AFCH.Text.prototype.removeDefaultSort = function () {
		// Literal segments are matched first (group 1 is their tag name) so they are
		// skipped over; the sort key is group 2, which only participates in a real match.
		const combinedRegex = new RegExp( literalSource + '|' + defaultSortRegex.source + '[ \\t]*\\n?', 'gi' );
		this.text = this.text.replace( combinedRegex, ( match, tag, sortKey ) => sortKey === undefined ? match : '' );
		return this.text;
	};

	AFCH.Text.prototype.addUncategorizedTag = function () {
		this.text = AFCH.removeTemplates( this.text, [ 'Uncategorized', 'ต้องการหมวดหมู่' ] );
		const activeText = this.getActiveWikitext();
		// THWIKI - {{subst:Lifetime}} adds categories when the page is saved
		const hasCategories = /\{\{\s*subst:Lifetime\s*\|/i.test( activeText ) || /\[\[\s*(?:Category|หมวดหมู่)\s*:\s*[^\]|]+(?:\|[^\]]*)?\]\]/i.test( activeText );
		if ( hasCategories ) {
			return '';
		}
		this.text = AFCH.removeTemplates( this.text, [ 'Improve categories' ] );
		return this.addWikitextToSection(
			'{{Uncategorized|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}',
			'improveCategories'
		);
	};

	AFCH.Text.prototype.updateOrphanTag = function ( hasBacklinks ) {
		this.text = AFCH.removeTemplates( this.text, [ 'Orphan', 'กำพร้า' ] );
		if ( hasBacklinks ) {
			return this.text;
		}
		return this.addWikitextToSection(
			'{{Orphan|date={{subst:CURRENTMONTHNAME}} {{subst:CURRENTYEAR}}}}',
			'maintenanceTags'
		);
	};

	AFCH.Text.prototype.updateShortDescription = function ( existingShortDescription, newShortDescription ) {
		const shortDescTemplateExists = /\{\{[Ss]hort ?desc(ription)?\s*\|/.test( this.text );
		const shortDescExists = !!existingShortDescription;

		if ( newShortDescription ) {
			// 1. No shortdesc - insert the one provided by user
			if ( !shortDescExists ) {
				this.addWikitextToSection( '{{Short description|' + newShortDescription + '}}', 'shortDescription' );

			// 2. Shortdesc exists from {{short description}} template - replace it
			} else if ( shortDescExists && shortDescTemplateExists ) {
				this.text = this.text.replace( /\{\{[Ss]hort ?desc(ription)?\s*\|.*?\}\}\n*/g, '' );
				this.addWikitextToSection( '{{Short description|' + newShortDescription + '}}', 'shortDescription' );

			// 3. Shortdesc exists, but not generated by {{short description}}. If the user
			//  has changed the value, save the new value
			} else if ( shortDescExists && existingShortDescription !== newShortDescription ) {
				this.addWikitextToSection( '{{Short description|' + newShortDescription + '}}', 'shortDescription' );

			// 4. Shortdesc exists, but not generated by {{short description}}, and user hasn't changed the value
			} else {
				// Do nothing
			}
		} else {
			// User emptied the shortdesc field (or didn't exist from before): remove any existing shortdesc.
			// This doesn't remove any shortdesc that is generated by other templates
			this.text = this.text.replace( /\{\{[Ss]hort ?desc(ription)?\s*\|.*?\}\}\n*/g, '' );
		}
	};

}( AFCH, jQuery, mediaWiki ) );
// </nowiki>
