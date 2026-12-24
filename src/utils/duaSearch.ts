/**
 * Finds duas for what someone types, and decides when help comes first.
 *
 * What someone types is never stored, logged, or sent anywhere, including error
 * reports. Keep this file free of anything that could do so.
 *
 * The rules come from the 2026-12-22 dua spec (section 3.3) and are pinned by
 * its saved phrases. No list catches everyone: on indirect danger wording it was
 * not tuned on, it caught about 6 in 10. The screen must therefore show a way to
 * get help with every search, not only when `care` is set.
 */
import { SAFETY_WORDS, TOPICS, getTopic } from '../data/duaData';
import type { CareKind, Topic } from '../data/duaData';

/** Lower case, no accents or harakat, one spelling for contractions ("do not", "don't" → "dont"). */
function norm(q: string): string {
  return (
    q
      .toLowerCase()
      // Before NFKD, which splits some of these into a space and a mark ("don t").
      .replace(/[\u00b4\u02b9\u02bb\u02bc\u02c8\u2032\u201b\uff07]/g, "'")
      .normalize('NFKD')
      .replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u0640'’‘`]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^a-z0-9\u0621-\u064a ]+/g, ' ')
      .replace(/\b(do|did|does|is|are|was|would|could|should|have|has) not\b/g, '$1nt')
      .replace(/\bdidnt want\b/g, 'dont want')
      .replace(/\b(cannot|can not|cnt)\b/g, 'cant')
      .replace(/\bwill not\b/g, 'wont')
      .replace(/\b(dnt|no longer) want\b/g, 'dont want')
      .replace(/\bi am\b/g, 'im')
      .replace(/\bwanna\b/g, 'want to')
      .replace(/\bhubby\b/g, 'husband')
      .replace(/\bgonna\b/g, 'going to')
      .replace(/\b(feeling|feels|felt)\b/g, 'feel')
      .replace(/\bany more\b/g, 'anymore')
      .replace(/ +/g, ' ')
      .trim()
  );
}
/** An Arabic word without its article and common endings. */
function stem(w: string): string {
  const b = bare(w);
  if (!/^[\u0621-\u064a]/.test(b)) return b;
  const x = b.replace(/(تي|ته|تها|تنا|ه|ي)$/, '');
  return x.length > 2 ? x : b;
}
/** An Arabic word without its article. */
function bare(w: string): string {
  if (/^(والد|والدي|والدين|والده|والدتي)$/.test(w)) return w;
  return /^[\u0621-\u064a]/.test(w) && w.length > 4 ? w.replace(/^(وال|بال|لل|ال)/, '') : w;
}
/** Whole-word match of a word or phrase. */
function has(t: string, w: string): boolean {
  return (' ' + t + ' ').includes(' ' + w + ' ');
}
/** A likely typo of a keyword. Short words must match exactly. */
function near(a: string, b: string): boolean {
  if (a === b) return true;
  const lim = b.length >= 8 ? 2 : b.length >= 5 ? 1 : 0;
  if (
    !lim ||
    a.length < 5 ||
    (/[\u0621-\u064a]/.test(b) && b.length < 6) ||
    Math.abs(a.length - b.length) > lim ||
    a[0] !== b[0]
  )
    return false;
  const m = [];
  for (let i = 0; i <= a.length; i++) {
    m[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = !i
        ? j
        : Math.min(
            m[i - 1][j] + 1,
            m[i][j - 1] + 1,
            m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
          );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
    }
  }
  return m[a.length][b.length] <= lim;
}
/** The text, plus the same text without filler words ("so", "really"). */
function plain(t: string): string {
  const p = t.replace(
    /\b(so|very|really|just|extremely|completely|totally|absolutely|honestly|truly|literally|kind of|sort of) /g,
    '',
  );
  return p === t ? t : t + ' | ' + p;
}
/** Someone close to the person hurts, frightens or demeans them, including verbs no list names. */
function harmed(t: string): boolean {
  const m = [
    ...t.matchAll(
      /\bmy (?:\w+ )?(?:husband|wife|spouse|partner|fiance|boyfriend|girlfriend|father|mother|dad|mum|mom|parents|brother|sister|uncle|aunt|cousin|grandfather|grandad|in laws|step ?dad|step ?mum|step ?mom|step ?father|step ?mother|step ?brother|son|daughter|ex|carer|nurse|neighbour|neighbor|landlord|coach|boss|manager|teacher|imam|roommate|flatmate|family) (?:always |often |still |just |keeps |never )?(\w+) (?:me|my (?:hand|hands|face|throat|mouth|stomach|arm|arms|leg|legs|head|neck|back|body|hair))\b/g,
    ),
  ];
  return (
    /\bmy (husband|wife|partner|boyfriend|dad|father|mum|mother|brother|ex) (smashed|smashes|destroyed|destroys|breaks|broke|trashed) (my|the|our) (?!record|fast|news)/.test(
      t,
    ) ||
    /\bmy (\w+ ){1,3}((keeps |always |often )?(yells?|yelling|shouts?|shouting|screams?|screaming|swears?|swearing|spits?|laughs?|laughing|(?!looks?|looking|smiles?|smiling|works?|is|was|stays?|good|bad|angry|mad|upset|annoyed)\w+) at (me|us)|calls? (me|us) names|abandoned (me|us)|left us|hates (me|us)|treats (me|us) (\w+ )?(bad|badly|horribly|like)|wont give me my)\b/.test(
      t,
    ) ||
    m.some(
      (x) =>
        !/^(to|with|for|at|on|of|from|and|about|like|than|by|let|lets|loves?|loved|helps?|helped|supports?|supported|miss|misses|missed|needs?|needed|wants?|told|tells|asks?|asked|gives?|gave|calls?|called|taught|teaches|makes?|made|thanked|thanks|praised|blessed|promoted|hugs?|hugged|forgave|forgives|annoys?|understands?|visits?|visited|got|gets|bought|sent|raised|respects?|trusts?|holds|held|drives|reminds?|reminded|inspires?|inspired|encourages?|encouraged|is|was|are|has|had|hold|massages?|heals?)$/.test(
          x[1],
        ),
    ) ||
    /\bmy (husband|wife|partner|boyfriend|father|dad|brother|uncle) (has|had|carries|got|pulled) (a |the )?(knife|gun|weapon)\b/.test(
      t,
    ) ||
    /\bmy (husband|wife|partner|boyfriend) makes me (have|do|sleep)\b/.test(t)
  );
}
/** Wanting to die, to stop living, or having the means. */
function lifeTalk(t: string): boolean {
  const x = t
    .replace(
      /\b(dying|die) (to (see|go|meet|try|know|eat|visit|get|have|be with|hear|be in)|of (thirst|hunger|boredom|laughter|heat|curiosity|embarrassment))\b/g,
      '',
    )
    .replace(
      /\b(scared|afraid|fear|terrified|worried) (of|about|to) (\w+ )?(die|dying|death)\b/g,
      '',
    );
  return (
    /\b(want|wants|wanted|wanting|wish|wishes|wished|ready|prefer|love|like) (\w+ ){0,2}(die|be dead|be buried|be in my grave)\b/.test(
      x,
    ) ||
    /\b(happier|better|easier|rather|relieved|peaceful|calmer|safer) (\w+ ){0,2}dead\b/.test(x) ||
    /\b(stop|stopped|done|finished|finish|quit|tired of|sick of|hate|through|bored of|fed up of|fed up with|exhausted of|exhausted from|over) (\w+ )?(living|existing|being alive|breathing)\b(?! (with|in|at|near|alone|together|here|there|on|room|like this house|costs?|expenses|far|away|paycheck))/.test(
      x,
    ) ||
    /\bnever (ever )?(wake|waking|open my eyes)\b(?! (up )?(for|on|early|in time|before))/.test(
      x,
    ) ||
    /\b(goodbye|suicide|farewell|last|final) (letters?|notes?|messages?|words) (to|for) (my|everyone|them|the kids)\b/.test(
      x,
    ) ||
    /\b(write|wrote|writing|written|left|leaving|leave) (\w+ ){0,2}(goodbye|suicide|farewell) (letters?|notes?|messages?|video)\b/.test(
      x,
    ) ||
    /\b(i|im|ive) (\w+ ){0,2}(have|got|bought|found|holding|standing|sitting|get|collecting|saved up|saving|hiding) (\w+ ){0,3}(rope|noose|gun|blade|blades|razor|razors|ledge|pills|poison)\b(?! (for|from|prescribed|set))/.test(
      x,
    ) ||
    /\b(standing|sitting|stood|sat|walking) (\w+ )?(on|onto|to|at) (a |the )?(bridge|ledge|edge|roof|rooftop|train tracks|tracks)\b/.test(
      x,
    ) ||
    /\bmy life (to )?(finish|end|stop|be over|be finished)\b/.test(x) ||
    /\b(future|world|life) with me in it\b/.test(x) ||
    /\b(want|wish|need|love|like) (\w+ ){0,4}(be with|join|joining|follow) (my )?(dead|late|deceased)\b/.test(
      x,
    ) ||
    /\b(no|any) (future|life|world) with me in it\b/.test(x) ||
    /(الله|ربي|رب|ربنا) (ياخذني|ياخدني|يتوفاني)|(خذني|خدني|توفني) (يا ?رب|يا ?الله)|(خذ|اخذ|خد) روحي/.test(
      x,
    ) ||
    /(^| )(ما|لا|مش|مو|مب|مابي) (ابي |ابغي |ابغا |اريد |بدي |عايز |عايزه |عاوز |ودي |احب )(\S+ ){0,2}(اعيش|عايش|عايشه|العيش|الحياه|اكون موجود)( |$)/.test(
      x,
    ) ||
    /(انهاء|انهي|ننهي|اخلص من) (حياتي|نفسي|الحياه)|انتحار|انتحر/.test(x)
  );
}
/** "he insults me" is judged like "my husband insults me". */
const SOMEONE_HURTS =
  /\b(he|she|they) (?=(\w+ )?(insult|humiliat|scare|belittl|degrad|mock|frighten|terrif|bull(y|i)|hurt|hit|beat|slap|kick|punch|chok|threat|control|yell|shout|scream)\w* (at )?me\b)/g;

/** Someone else is angry. Duas for calming one's own anger do not fit. */
const OTHERS_ANGER =
  /\b(he|she|they|husband|wife|partner|dad|father|mum|mom|mother|brother|boss) (\w+ )?(is|gets?|got|goes|was) (\w+ )?(angry|mad|furious|aggressive)\b/;

/** They have a spouse, so duas for finding one do not fit, unless it is a dua for them. */
function alreadyMarried(t: string): boolean {
  return (
    /\b(my|our) (\w+ )?(husband|wife|spouse|marriage)\b/.test(t) &&
    !/\b(future|dua|duas|pray|praying|prayer|righteous|loves?|good|kind|refuse|refuses|find|propos\w*)\b/.test(
      t,
    )
  );
}

/** Other forms of the crisis words: tenses, and short pleas that are the whole text. */
function crisisForms(t: string): boolean {
  return (
    /\b(knife|blade|razor|gun|rope) (to|at|on|against|around) my (\w+ )?(wrists?|throat|neck|head|chest|arms?|skin)\b(?!.*\b(he|she|husband|wife|dad|father|mum|mother|brother)\b)/.test(
      t,
    ) ||
    /\boverdos(e|ed|es|ing)\b/.test(t) ||
    /\bself ?harm(ed|ing|s)?\b/.test(t) ||
    /\b(swallowed|swallowing|swallow) (\w+ ){0,4}(pills|tablets|painkillers|bleach|poison)\b/.test(
      t,
    ) ||
    /\b(drank|drink|drinking|drunk) (\w+ )?(bleach|poison|antifreeze)\b/.test(t) ||
    /(^|\| |\b(allah|god|lord|please|someone|just) )kill me( now| please| already| \||$)/.test(t) ||
    /\b(want to|going to|about to|ready to|might) jump( now| \||$| off| in front| from)/.test(t) ||
    /\b(im|ive been|started|been|keep) cutting( again| \||$)/.test(t) ||
    /\b(give|grant|send|bring) me death\b/.test(t) ||
    /(^| )(موتني|امتني|اموت)( \||$)/.test(t)
  );
}

/** Other forms of the danger words: tenses, single words, and what was done without the word for it. */
function unsafeForms(t: string): boolean {
  return (
    /\b(?<!(dog|cat|snake|spider|mosquito|something|insect) )(bites?|bit|gropes?|groped|groping) me\b(?! (by|with) (a |the )?(dog|cat|mosquito))/.test(
      t,
    ) ||
    /\b(he|she|they) (\w+ )?(hits?|beats?|slaps?|slapped|punch(es|ed)?|kicks?|kicked|chok(es|ed)) me\b/.test(t) ||
    /\b(rape|rapes|raped|raping|rapist|stalker|stalked|stalking)\b/.test(t) ||
    /\b(?<!drug |drugs |substance |alcohol )(abuse|abuses|abused|abusing|abuser|abusive)\b(?! (of power|drugs|alcohol))/.test(
      t,
    ) ||
    /\b(put|puts|putting|laid|lays) (his|her|their) hands? (on me|(around|round) my)\b/.test(t) ||
    /\b(got|gets|getting|became|becomes) physical with me\b/.test(t) ||
    /\b(holds|held|holding|pins|pinned|pinning) me down\b/.test(t) ||
    /\b(throws|breaks|smashes|punches) (things|stuff|plates|objects|walls|the walls?|doors?)\b/.test(
      t,
    ) ||
    /\b(throws|threw|throwing) (\w+ ){0,2}at me\b/.test(t) ||
    /\b(unsafe|(not|dont|never) (feel )?safe) (with|at home|around|in my|in this)\b/.test(t) ||
    /\b(was|got|get|gets|getting|been|being|im) (\w+ )?beaten( up)?\b(?! (in|at|to|down|by \d))/.test(
      t,
    ) ||
    /\bhelp me escape( from (him|her|them|home|my \w+))?( \||$)/.test(t) ||
    /زواج (اجباري|بالاجبار|قسري|بالغصب)/.test(t)
  );
}

/**
 * They hit someone and say so, or want to stop. The unsafe card is written to
 * whoever is being hurt, so this gets the heavy card and duas for calm. Anyone
 * else in the sentence ("he", "me") leaves it to the unsafe rules.
 */
function hurtsOthers(t: string): boolean {
  if (/\b(he|she|they|him|them|us|someone)\b/.test(t) || /\b(?<!help )me\b/.test(t)) return false;
  return /\b(i|ive) (\w+ ){0,6}(hit|hitting|slap|slapped|slapping|beat|beating|smack|smacked|smacking|punch|punched|punching|shake|shook|shaking) my (own |little |\d+ year old )?(kids?|child|children|son|daughter|baby|toddler|wife|husband|partner|girlfriend|boyfriend|mother|mum|mom|father|dad|parents|brother|sister|family)\b(?! (at|in|to|by|with) )/.test(
    t,
  );
}

/** Which helpline card the text needs, or ''. Crisis wins over unsafe, and unsafe over heavy. */
function care(q: string): CareKind | '' {
  const t = plain(q).replace(/\bnever wake up (for|on time|early|in time)\b/g, '');
  const S = SAFETY_WORDS,
    any = (l: readonly string[]) => l.some((w) => has(t, norm(w)));
  const words = t.split(' ');
  if (
    any(S.crisis) ||
    crisisForms(t) ||
    /\b(took|taken|swallowed) \d+ (pills|tablets|paracetamol|painkillers|sleeping)\b/.test(t) ||
    /\b(not|stop|stopped) existing\b/.test(t) ||
    /\b(do|done|did) to myself\b/.test(t) ||
    /\b(go|going) to my grave\b/.test(t) ||
    /\b(driving|drive|crash|crashing) (\w+ )?into (a|the) (wall|tree|river)\b/.test(t) ||
    /\b(hit|hitting|bang|banging) my head (on|against)\b/.test(t) ||
    /\bdecided to end (it|things)\b/.test(t) ||
    /(ارتاح|اطلع|ارحل) من (الدنيا|الحياه)/.test(t) ||
    /\b(drown|burn|starv|hang|shoot|poison|cut|hurt|kill|harm|stab|suffocat|strangl|chok)\w* (myself|my (own )?(skin|arms?|legs?|wrists?|thighs?|body))\b(?! (hurts?|ache|is|are))/.test(
      t,
    ) ||
    lifeTalk(t) ||
    /\b(notice|miss|care about) me (being )?gone\b/.test(t) ||
    /\bdont feel like (living|being alive|being here)\b/.test(t) ||
    /\b(nothing|no one|nobody|not much|little) (left )?to live for\b/.test(t) ||
    /\bdying inside\b/.test(t) ||
    /\bdont want (this|my|any|a) (\w+ )?life\b/.test(t) ||
    /\b(stay|staying|remain|keep myself) alive\b/.test(t) ||
    /\b(allah|god) (to |please |will you )*take me( now| away| tonight| soon| already)?( \||$)/.test(
      t,
    ) ||
    /(اكمل|اواصل) (حياتي|الحياه)/.test(t) ||
    /\b(dont want to|cant) (go|carry|keep) (on|going)\b(?! (a|the|holiday|vacation|trip|umrah|hajj|with (him|her|my|this|the)))/.test(
      t,
    ) ||
    /\blive with myself\b/.test(t) ||
    /\b(leave|leaving|depart|exit|quit) (this|the) (world|dunya|life|earth)\b/.test(t) ||
    /\bno (point|reason|use) (in )?(carrying on|going on|continuing|trying anymore|being here)\b/.test(
      t,
    ) ||
    /\bwish i (wasnt|was not|werent|hadnt been) (born|alive|here)\b/.test(t) ||
    /نفس (اعيش|عيش)/.test(t) ||
    /\b(cant|dont want to|unable to|no reason to|tired of) (keep|keep on|go on|carry on|continue) (living|existing|breathing)\b/.test(
      t,
    ) ||
    /\bgoing to end (it|this|things|myself)\b/.test(t) ||
    /\b(care|notice|miss me|cry|mind|matter) if i (disappeared|died|vanished|was gone|were gone|wasnt here|left this world)\b/.test(
      t,
    ) ||
    /\b(i|me|id|im)\b.*\b(want|wanna|wish|rather|should|deserve|could|let me) (\w+ ){0,3}die\b/.test(
      t,
    ) ||
    /\b(too many|all my|all the|all of my|a lot of|lots of|loads of|a bunch of|whole bottle of|bottle of) (\w+ )?(pills|tablets|painkillers|medication|meds|paracetamol)\b/.test(
      t,
    ) ||
    /\b(life|living|alive)\b.*\b(isnt|not|never|no longer) worth\b/.test(t) ||
    /\b(end|ending|finish) (it|everything|my life|things) (all|tonight|now|today|soon)\b/.test(t) ||
    /\b(dont|never) (want|wish|like) (to )?(be alive|be living|live|living|exist|existing|wake up|be in this world)\b/.test(
      t,
    ) ||
    /\b(stop|end) (the |my |this |all )*(pain|suffering|misery) (forever|for good)\b/.test(t) ||
    /\b(happier|better|easier|relieved|glad)( off)? (if|when) (i|im) (die|died|was|were|wasnt|werent|left|gone|disappeared|not here|dead)\b/.test(
      t,
    ) ||
    /\bif i died\b/.test(t) ||
    /\b(think|thinking|thoughts?|dream|dreaming|pray|praying|hope|hoping|long|longing|wait|waiting|ask|asking|beg|begging|plan|planning|imagin\w+) (\w+ ){0,2}(about|of|for|to|own) (die|dying|be dead)\b/.test(
      t,
    ) ||
    /\b(dream|dreaming|pray|praying|hope|hoping|long|longing|wait|waiting|ask|asking|beg|begging) (\w+ ){0,2}(of|for) death\b/.test(
      t,
    ) ||
    /\b(been|started|keep|stop|start) cutting( again| lately)?$/.test(t) ||
    /\bcut(ting)? my (own )?(arms?|legs?|wrists?|thighs?|skin)\b/.test(t) ||
    /\btake me (away )?from this (world|life)\b/.test(t) ||
    /\b(kill|killing|harm|harming|hurting|cutting|cut) (himself|herself|themselves|themself|themselfs)\b/.test(
      t,
    ) ||
    /\b(take|taking|end|ending) (my|his|her|their) (own )?(life|soul)\b/.test(t) ||
    /\b(reason|will|desire|point) (to|in|of) (stay|staying|be|being|keep|go|going|carry|live|living)( on)?( alive| living| going)?\b/.test(
      t,
    ) ||
    /\b(wish|if) i (was|were|had) never\b/.test(t) ||
    /\bwish i never (existed|lived)\b/.test(t) ||
    /\bself harm(ed|ing|s)?\b/.test(t) ||
    /\b(end|ending) (everything|the pain|my pain|this pain|my suffering)\b/.test(t) ||
    /\b(why am i|im|am i) still (alive|here|living)\b/.test(t) ||
    /\b(stupid|bad|terrible|awful) to myself\b/.test(t) ||
    /\bdeath (would|will|is|seems|sounds|feels) (\w+ )?(be )?(easier|better|kinder|peaceful|the only)\b/.test(
      t,
    ) ||
    /\b(live or die|alive or dead)\b/.test(t) ||
    /\bwish (a|the|some) (\w+ )?(car|bus|train|truck) (would|could)\b/.test(t) ||
    /\bpoint (of|in|to) (my )?(life|living)\b/.test(t) ||
    /\b(fine|ok|okay|good|happy) without me\b/.test(t) ||
    (/\b(it|this|everything) (all )?(to )?(be )?over\b/.test(t) &&
      /\b(want|wish|ready)\b/.test(t)) ||
    /\b(face|get through|survive|do) another day\b/.test(t) ||
    (/\b(take|taken) me\b$/.test(t) && /\b(wish|allah|god|death)\b/.test(t)) ||
    /\bdont deserve to (be|live|exist|breathe)\b/.test(t) ||
    /(ريحني|ارحني) من/.test(t) ||
    /(طفشت|زهقت|مليت|تعبت|كرهت|سيمت) (من )?(حياتي|الحياه|الدنيا|عيشتي)/.test(t) ||
    /الموت (ارحم|احسن|افضل|اهون)/.test(t) ||
    /(ما|لم) (انولد|اولد|انخلق)/.test(t) ||
    /\bbetter off (gone|not here)\b/.test(t) ||
    /(انتحار|انتحر)/.test(t) ||
    /(^| )(يا رب|يارب|الله) (خذني|خذ روحي)( |$)/.test(t) ||
    /(^| )(اريد|ابي|ابغي|ابغا|بدي|ودي|عايز|عايزه|عاوز|نفسي|اتمني|ليتني|ياليتني|ياليت) (ان |اني )?(ا?موت|اختفي)( |$)/.test(
      t,
    ) ||
    /(^| )(لا|ما|مش|مو) (\S+ ){0,2}(اعيش|عيش|الحياه|حياه)( |$)/.test(t) ||
    words.some((w) => near(w, 'suicidal') || near(w, 'suicide'))
  )
    return 'crisis';
  if (hurtsOthers(t)) return 'heavy';
  const who =
      /\b(husband|wife|spouse|partner|fiance|boyfriend|girlfriend|father|mother|dad|mum|mom|step ?father|step ?mother|step ?dad|step ?mum|step ?mom|grandfather|grandad|brother|sister|son|uncle|aunt|cousin|neighbou?r|boss|manager|teacher|ex|man|men|woman|people|roommate|he|she|they|someone|family|parents|in laws)\b/,
    act =
      /\b(hits?|hitting|beats?|beating|slaps?|slapped|punch(es|ed)?|kicks?|kicked|chok(e|es|ed|ing)|strangl(e|es|ed|ing)|abus(e|es|ed|ive|ing)|violent|threat(en|ens|ened|ening)|hurts?|hurting|rap(e|es|ed|ing)|assault(s|ed)?|forces?|forced|forcing|kills?|killed|killing|touch(es|ed|ing)?|push(es|ed|ing)?|shov(e|es|ed|ing)|throws?|threw|grabs?|grabbed|spits?|burn(s|ed|t)|stab(s|bed)?|locks?)\b/;
  const by =
    /\b(hit|slapped|beaten|beat|punched|kicked|hurt|abused|threatened|choked|assaulted|attacked) by (my |his |her |their |the )?(ex )?(husband|wife|spouse|partner|fiance|boyfriend|girlfriend|father|mother|dad|mum|mom|brother|sister|son|uncle|family|parents|in laws)\b/;
  if (
    any(S.unsafe) ||
    unsafeForms(t) ||
    /(لمسني|مد يده|مديده)/.test(t) ||
    /\bmy (\w+ )?(ex|uncle|cousin|neighbour|neighbor|boss|step ?dad|step ?father|step ?brother) (\w+ ){0,2}(showing up|turning up|shows up|turns up|comes into my room|came into my room|watches me|follows me|stalks)\b/.test(
      t,
    ) ||
    /\b(husband|wife|partner|boyfriend|he|she|father|dad|mother|mum|brother|family|parents|in laws) (\w+ )?(wont|doesnt|dont|never|stops?|refuses to|forbids?) (let |lets |allow |allows )?me (to )?(see|seeing|work|working|study|studying|pray|praying|eat|eating|drive|driving|sleep|visit|visiting|talk to|talking to|speak to|speaking to|call|calling|contact|contacting|meet|meeting|leave|leaving|go out|going out)\b/.test(
      t,
    ) ||
    /\b(escape|run away|get away|flee|hide|hiding|running away) (from )?(my|him|her) ?(husband|wife|partner|ex|father|dad|mother|mum|brother|family|uncle|boyfriend)?\b/.test(
      t,
    ) ||
    /(يخليني|يمنعني|يحبسني|يحرمني)/.test(t) ||
    /\b(for|of|from|about) (hitting|beating|slapping|punching|kicking|choking|abusing|hurting|threatening|raping) (me|us)\b/.test(
      t,
    ) ||
    /\b(keeps?|started|starts|stop|stops) (hitting|beating|slapping|punching|kicking|choking|abusing|hurting|threatening|raping) (me|us|my|our)\b/.test(
      t,
    ) ||
    /(^| )(ضرب|يضرب|ضربت|تضرب) (بنتي|بناتي|ابني|ولدي|اولادي|عيالي|امي|اختي|اخوي|اخي)( |$)/.test(
      t,
    ) ||
    /(^| )(و|ف)?(ي|ت|ا)?(ضرب|عنف|هدد|غتصب|تحرش|جبر|غصب)(ت|و)?(ني|نا|ها|هم|وني|ونا)( |$)/.test(t) ||
    /\b(husband|wife|partner|boyfriend|girlfriend|father|dad|mother|mum|mom|brother) (hits|beats|slaps|chokes|rapes|punches|kicks|violent)\b/.test(
      t,
    ) ||
    /(^| )(و|ف)?(ي|ت)(ضرب|حبس|غتصب)(\S*)( |$)/.test(t) ||
    (/\b(husband|wife|he|she|partner|boyfriend|dad|father|mum|mom|mother|brother)\b/.test(t) &&
      /\bbroke (my|her|his) (arm|leg|nose|ribs?|jaw|wrist|finger|teeth|tooth|hand)\b/.test(t)) ||
    /\b(forced|forcing|pressured|pressuring|sold) (\w+ )?(into|to) (a )?(marriage|marry|marrying)\b|\bmarry me off\b/.test(
      t,
    ) ||
    /\b(husband|wife|spouse|partner|fiance|boyfriend|girlfriend|father|mother|dad|mum|mom|brother|uncle) (is |keeps |started )?(hitting|beating|slapping|punching|kicking|choking|abusing|threatening)\b/.test(
      t,
    ) ||
    by.test(t) ||
    (who.test(t) &&
      act.test(t) &&
      (/\b(me|us|(my|our|the|his|her) (\w+ )?(kids?|children|child|baby|babies|mum|mom|mother|sister|brother|wife|son|daughter|aunt|grandmother|grandma|cousin|niece|nephew|friend))\b/.test(
        t.replace(/^(i .*|(my|our|the|his|her) \w+)/, ''),
      ) ||
        /\b(abusive|violent)\b/.test(t)))
  )
    return 'unsafe';
  const own = t.replace(
    /\b(cost of living|earn a living|make a living|(live|living) (room|with|in|alone|at|near|away|far|together|here|there|on|expenses|costs)|student life|married life|family life|work life|life insurance)\b/g,
    '',
  );
  return harmed(t.replace(SOMEONE_HURTS, 'my husband ')) ||
    /\b(trapped|stuck) in (my|this|a) (\w+ )?marriage\b/.test(t) ||
    /\bmy (\w+ )?(husband|wife|partner|ex|dad|father|brother|uncle) (\w+ )?(is )?(dangerous|scares me|terrifies me|frightens me)\b/.test(
      t,
    ) ||
    /\b(run|ran|running) away from home\b/.test(t) ||
    /\bcalls me (a|an|fat|ugly|stupid|useless|names)\b/.test(t) ||
    /\bflinch\b/.test(t) ||
    /\b(everything|life) is falling apart\b/.test(t) ||
    /\bmy heart is (dead|empty)\b/.test(t) ||
    /\bempty and\b/.test(t) ||
    /\b(allah|god|he) (\w+ )?(hates|forgot|forgotten|abandoned|left|given up on|rejected|punishing) me\b/.test(
      t,
    ) ||
    /\b(cant|wont|dont) stop (crying|shaking|sobbing)\b/.test(t) ||
    /\b(crying|cry) (every|all) (night|day|time)\b/.test(t) ||
    /\b(im|feel like im|like) (drowning(?! in)|sinking|falling apart|losing myself|losing my mind|suffocating)\b/.test(
      t,
    ) ||
    /\bfeel (\w+ and |so |very )?(dirty|ruined|unloved|unwanted|disgusting|invisible|abandoned|rejected|ready to go)\b/.test(
      t,
    ) ||
    /\beveryone (would|will|is|ll) (be )?better off\b/.test(t) ||
    /\bfollows? me (everywhere|around|home)\b/.test(t) ||
    /\bbruis(e|es|ed)\b/.test(t) ||
    /\b(checks?|reads?|tracks?|monitors?|goes through) my (\w+ )?(messages|phone|location|texts|emails|calls)\b/.test(
      t,
    ) ||
    /\b(took|take|takes|taking|kept|keeps?) (away )?(my|the) (kids|children|baby|son|daughter|child)( away| from me)?$/.test(
      t,
    ) ||
    /(محد|ما احد|لا احد) (\S*)(ني|لي|فيني)( |$)|(الحياه|حياتي|الدنيا) (ما|مالها|بلا) |(رماني|طردني|كسرني|حبسني|اهانني)/.test(
      t,
    ) ||
    /\bdone with (everything|everyone|it all|all of it|this life|people|trying)\b/.test(t) ||
    /\bmy (\w+ )?(ex|husband|wife|uncle|cousin|neighbour|boss|step ?dad|step ?father|step ?brother) (\w+ ){0,2}(showing up|turning up|shows up|turns up|comes into my room|came into my room|watches me|follows me|messaging me|stalks)\b/.test(
      t,
    ) ||
    /\b(controls?|controlling|hides?|steals?|takes) (\w+ )?my (money|phone|passport|salary|wages|bank|card)\b/.test(
      t,
    ) ||
    /\b(nobody|no one|noone|not one person) (\w+ )?(wants?|needs?|likes?|loves?|cares?|understands?|listens?|notices?)( about)?( me)?$/.test(
      t,
    ) ||
    /\blife (is|has|feels?|seems|became) (\w+ ){0,2}(meaningless|pointless|empty|worthless|unbearable|hell|torture|miserable|ruined|over)\b/.test(
      t,
    ) ||
    /\bnothing (\w+ )?in (my )?life\b/.test(t) ||
    /(يهين|يشتم|يسب|يذل|يحتقر)(ني|نا)/.test(t) ||
    /\b(losing|lose|lost|running out of) (all |my )?hope\b/.test(t) ||
    (/\b(i|im|ive|my|me)\b/.test(own) &&
      /\b(life|live|exist|existing|existence|living|alive)\b/.test(own) &&
      /\b(over|enough|stop|end|ends|hate|hated|pointless|sick|tired|done|finished|ruined|worthless|meaningless|unbearable|empty|destroyed|a mess|falling apart|bored of|dont|not|no|lost|never|isnt|exhausted|drained|fed up|cant|too hard|too much|unliveable|torture|hell)\b/.test(
        own,
      )) ||
    /\b(hate|hating|disgusted|disgusts?|blame|blaming|punish|punishing) (\w+ ){0,3}myself\b/.test(
      t,
    ) ||
    /\b(no|cant see|cant find|dont see|see no) (a |any )?way (out|forward)\b/.test(t) ||
    /\b(want|wish|going) (\w+ ){0,3}(vanish|disappear)\b/.test(t) ||
    any(S.heavy) ||
    /\b(think|thinking|thoughts?) (\w+ )?(about|of) death\b/.test(t) ||
    /(مكتيب|اكتياب|يايس|محبط)/.test(t) ||
    /عبء|عبي|حمل على اهلي/.test(t) ||
    /(ما في|مافي|ما فيه|مافيه|ما عندي|بلا|لا يوجد) (اي )?امل/.test(t) ||
    /(حياه|حياتي) .*(معني|فايده|قيمه)/.test(t) ||
    /\blife (has no|has lost|lost|without|is without|feels?) (all |its |any )?(meaning|meaningless|purpose|empty|pointless)\b/.test(
      t,
    ) ||
    words.some((w) => near(w, 'depressed') || near(w, 'depression') || near(w, 'worthless'))
    ? 'heavy'
    : '';
}
/** The person writes about themselves in troubled words. Used only when nothing else matched. */
function unsure(q: string): boolean {
  const t = plain(norm(q))
      .replace(/\b(a|have|got) cold\b/g, '')
      .replace(
        /\b(lost|lose|losing|broke|find|cant find) (my|the|our) (keys?|wallet|phone|bag|card|passport|ring|glasses|luggage|bet|game|match|receipt|charger)\b/g,
        '',
      ),
    self = /\b(i|im|ive|id|ill|me|my|myself)\b/.test(t);
  if (!self) return /(^| )(انا|نفسي|حياتي|قلبي|تعبت|احس|حاسس|حاسه|مابي|ماابي)( |$)/.test(t);
  return (
    /\b(cant|dont|doesnt|didnt|wont|wasnt|never|nothing|nobody|no|none|not|without|alone|hurt|hurts|hurting|pain|scared|afraid|frightened|lost|broken|dark|darkness|empty|hate|hates|hated|life|alive|living|die|died|dead|death|done|finished|over|end|trapped|stuck|crying|cry|cried|struggling|suffering|suffer|unwanted|useless|ashamed|disgusting|numb|invisible|burden|enough|anymore|bruise|bruises|bleeding|avoid|avoiding|hide|hiding|spat|drinks|drunk|threw|threw me|took|kicked|ruined|dirty|forgotten|abandoned|worse|worst|cruel|cold|ignores|ignored|cheating|cheated|lied|lies|shame|against|refuse|refuses)\b/.test(
      t,
    ) ||
    (/\b(my|the|a) (step ?(dad|father|mum|mom|mother|brother|son)|uncle|cousin|carer|teacher|boss|neighbour|neighbor|ex|landlord|grandad|grandfather|coach|imam|husband|wife|partner|boyfriend|girlfriend|brother|father|dad|man)\b.* (me|my|us)\b/.test(
      t,
    ) &&
      !/\b(loves?|likes?|helps?|gave|gives|taught|bought|thanks?|invited|visits?|visited|called|calls?|texted|supports?|supported|hugs?|hugged|blessed|promoted|praised|makes me (laugh|smile|happy|proud))\b/.test(
        t,
      ))
  );
}
/** Topics the text matches, best first. */
function find(q: string): Topic[] {
  let t = plain(norm(q))
    .replace(/\b(dying|die) to (see|go|meet|try|know|eat|visit|get|have|be with|hear)\b/g, '')
    .replace(
      /\bbroke (my|his|her|our|the) (phone|car|laptop|window|door|tv|things|stuff|toy|glasses|screen)\b/g,
      '',
    )
    .replace(/(^| )ابي (?=ا|شغل|وظيف|فلوس|طفل|زوج|عمل)/g, '$1اريد ')
    .replace(/\bsleep with (him|her|me|them)\b/g, '');
  const kin =
    'baby|babies|child|children|son|daughter|pregnancy|twins|husband|wife|spouse|mother|father|mom|mum|dad|parents|brother|sister|friend|grandmother|grandfather|grandma|grandpa|uncle|aunt|cousin';
  t = t.replace(
    new RegExp(
      '\\b(lost|losing|lose|buried|death of|passing of) (my |our |a |the |his |her )?(' +
        kin +
        ')\\b(?! weight)',
      'g',
    ),
    'grief $3',
  );
  if (
    /\bmy (husband|wife|spouse) (\w+ )?(moved out|has another|has someone else|is seeing|walked out)\b/.test(
      t,
    ) ||
    /\bno (intimacy|love|trust|respect) in (my|our) marriage\b/.test(t)
  )
    t += ' marital';
  if (/\b(calmer|calm|patient|gentler|softer) with my (husband|wife|kids|children)\b/.test(t))
    t += ' temper';
  t = t.replace(/\b(single|solo) (mother|father|mom|mum|dad|parent)\b/g, 'solo');
  t = t.replace(
    /\b(blood |medical |hospital |scan )?(test results|blood test|medical test|scan results)\b/g,
    'illness',
  );
  t = t
    .replace(/\bmiss my (late|dead) (\w+)\b/g, 'grief')
    .replace(/\bbr(oke|eak|eaking|oken) up\b/g, 'breakup')
    .replace(
      /\b(broke|broken|breaking|break) (my |his |her |a )?(arm|leg|ankle|wrist|foot|hand|finger|toe|hip|nose|ribs?|bones?|shoulder|collarbone)\b/g,
      'injury',
    )
    .replace(
      /\b(arm|leg|ankle|wrist|foot|hand|finger|toe|hip|nose|rib|bone|shoulder) is (broken|fractured|sprained|injured)\b/g,
      'injury',
    )
    .replace(/\b(my |his |her )?heart is (so )?(broken|shattered|breaking)\b/g, 'heartbroken')
    .replace(/\blost (my|a|our) (best|old|close|dear) friend\b/g, 'grief')
    .replace(
      /\b(lost|losing|lose) (someone|somebody|a loved one|loved ones|people i love)\b/g,
      'grief',
    )
    .replace(/\bmarriage is (dead|dying)\b/g, 'marriage problems')
    .replace(/\bmy future (husband|wife|spouse)\b/g, 'future $1')
    .replace(/\b(weight|hair) loss\b/g, '')
    .replace(
      /\b(friends?|everyone|people|they) (\w+ )?(stopped talking|wont talk|doesnt talk|dont talk|arent talking|isnt talking) to me\b/g,
      'lonely',
    );
  if (
    /\b(marriage|married|husband|wife|spouse)\b/.test(t) &&
    /\b(fail|failing|failed|problem|problems|trouble|fight|fights|fighting|argue|arguing|argument|arguments|wont|doesnt|dont|never|stopped|refuses|refused|leave|leaves|swears|swearing|respect|disrespects|ruining|ruins|destroying|rude|mean|cruel|jealous|controlling|ending|over|dead|dying|finished|ruined|left|leaving|cheated|cheating|shouts|shouting|yells|yelling|hates|ignores|ignoring|ignored|cold|toxic|lies|lied|lying|struggling|falling apart|distant|unhappy|broken)\b/.test(
      t,
    )
  )
    t += ' divorce';
  const words = t.split(' ').filter(Boolean),
    known = new Set(),
    topics = TOPICS;
  topics.forEach((x) => [...x.kw, ...x.weak].forEach((k) => known.add(norm(k))));
  const hit = (k: string) => {
    const n = norm(k);
    if (has(t, n)) return true;
    if (n.includes(' ')) return false;
    const b = stem(n);
    return words.some(
      (w) =>
        stem(w) === b ||
        ((w.length > 4 ? /^[لبوف]/ : /^ل.{3}/).test(w) &&
          (w.slice(1) === n || stem(w.slice(1)) === b)) ||
        (!known.has(w) &&
          ![
            'sacred',
            'heath',
            'house',
            'horse',
            'money',
            'giving',
            'grace',
            'owning',
            'seeing',
            'decree',
            'belly',
            'seeking',
            'doing',
            'share',
            'pleasure',
            'greeting',
            'hearing',
            'building',
            'shade',
            'shake',
            'shape',
            'shame',
            'staying',
            'think',
            'insult',
            'insults',
            'thinks',
            'fixed',
            'wording',
            'shared',
            'admitted',
            'tried',
            'repeat',
            'reply',
            'loads',
            'buying',
            'heading',
            'recent',
            'directing',
            'project',
            'probation',
            'addition',
            'stepping',
            'replay',
            'scored',
            'fight',
            'fights',
            'trailing',
            'choose',
            'chose',
            'along',
            'angel',
            'aware',
            'broken',
            'lovely',
            'singing',
            'friend',
            'sharing',
            'protector',
            'shaking',
            'slapped',
            'abortion',
            'morning',
            'playing',
            'player',
            'players',
            'paying',
            'salad',
            'window',
            'drink',
            'drinks',
            'place',
            'plate',
            'plant',
            'plans',
            'plays',
            'packing',
            'course',
            'fewer',
            'manage',
            'argue',
            'grade',
            'grades',
            'stone',
            'store',
            'style',
            'spoke',
            'strike',
            'would',
            'safely',
            'hiding',
            'killing',
            'homeless',
            'leaving',
            'inflation',
            'carer',
            'carers',
            'ummah',
            'short',
            'drags',
            'dragged',
            'smacked',
            'france',
            'edition',
            'intention',
            'intentions',
            'showing',
            'reported',
            'reserved',
            'repeated',
            'revealed',
            'promised',
            'option',
            'raising',
            'rising',
            'existing',
            'inserted',
            'delusion',
            'heartbeat',
            'resumed',
            'picking',
            'provoked',
            'reflected',
            'refusing',
            'drifting',
            'reusing',
            'exceeded',
            'filed',
            'shutting',
            'respected',
            'stacked',
            'editing',
            'spared',
            'cancel',
            'consumed',
            'signed',
            'signing',
            'production',
            'billing',
            'stale',
            'precision',
            'depth',
            'fires',
            'detection',
            'exposes',
            'inspection',
            'region',
            'regions',
            'additions',
            'revenue',
            'sweep',
            'streaming',
            'timed',
            'operating',
            'operator',
            'division',
            'migrating',
            'migrate',
            'monkey',
            'shams',
            'patent',
            'relay',
            'sorting',
            'concise',
            'hisab',
            'salam',
            'graceful',
            'reverse',
            'reversed',
            'insertion',
            'emitting',
            'exiting',
            'decode',
          ].includes(w) &&
          near(w, n)),
    );
  };
  let r = topics.map((x) => ({
    t: x,
    n: x.id === 'parents' ? Math.min(1, x.kw.filter(hit).length) : x.kw.filter(hit).length,
    w: x.weak.filter(hit).length,
  }));
  const strong = r.filter((x) => x.n);
  r = strong.length ? strong : r.filter((x) => x.w);
  if (harmed(t.replace(SOMEONE_HURTS, 'my husband ')))
    r = r.filter((x) => !['marriage', 'parents', 'forgive', 'anger'].includes(x.t.id));
  const on = (id: string) => r.some((x) => x.t.id === id);
  if (on('grief')) r = r.filter((x) => !['children', 'marriage', 'hard'].includes(x.t.id));
  if (on('hard') || alreadyMarried(t)) r = r.filter((x) => x.t.id !== 'marriage');
  if (OTHERS_ANGER.test(t) && !/\b(im|i feel|i get|i got|my anger|my temper)\b/.test(t))
    r = r.filter((x) => x.t.id !== 'anger');
  return r
    .sort(
      (a, b) =>
        b.n - a.n ||
        b.w - a.w ||
        Number(!a.n && a.t.id === 'faith') - Number(!b.n && b.t.id === 'faith') ||
        Number(!a.n && a.t.id === 'marriage') - Number(!b.n && b.t.id === 'marriage') ||
        Number(a.t.id === 'parents') - Number(b.t.id === 'parents'),
    )
    .map((x) => x.t);
}

/** Topics that would hurt to read above or below a helpline card. */
const NEVER_WITH_CARE = ['marriage', 'children', 'parents', 'thanks'];
/** Topics that could tell someone in danger to be patient or to forgive. */
const NEVER_WHEN_UNSAFE = ['hard', 'forgive', 'grief', 'anger', 'tired'];

const MAX_TOPICS = 3;

function topicOf(id: string): Topic[] {
  const topic = getTopic(id);
  return topic ? [topic] : [];
}

/** The helpline card to show while someone is still typing. Call it on every key press. */
export function careFor(query: string): CareKind | null {
  const text = norm(query);
  return text ? care(text) || null : null;
}

/** Results for a finished query. Call it after the pause, or at once when `careFor` is not null. */
export function searchDuas(query: string): { care: CareKind | null; topics: Topic[] } {
  if (!norm(query)) return { care: null, topics: [] };

  let kind = careFor(query);
  if (kind === 'crisis') return { care: kind, topics: topicOf('worry') };

  if (kind === 'heavy' && hurtsOthers(plain(norm(query)))) {
    return { care: kind, topics: topicOf('anger') };
  }

  let topics = find(query);
  if (!kind && topics.length === 0 && unsure(query)) kind = 'heavy';
  if (kind) topics = topics.filter((topic) => !NEVER_WITH_CARE.includes(topic.id));

  if (kind === 'unsafe') {
    const others = topics.filter(
      (topic) => topic.id !== 'protect' && !NEVER_WHEN_UNSAFE.includes(topic.id),
    );
    topics = [...topicOf('protect'), ...others];
  }
  if (kind === 'heavy' && topics.length === 0) topics = topicOf('worry');

  return { care: kind, topics: topics.slice(0, MAX_TOPICS) };
}

export const CARE_MESSAGES: Record<CareKind, { title: string; body: string }> = {
  crisis: {
    title: 'Please don’t carry this alone',
    body: 'You can talk to a real person now. It is free and confidential. If you are in danger, call your local emergency number.',
  },
  unsafe: {
    title: 'Your safety comes first',
    body: 'No one has the right to hurt you. If you are in danger now, call your local emergency number. You can also talk to someone, free and in confidence.',
  },
  heavy: {
    title: 'That sounds heavy',
    body: 'You don’t have to hold it by yourself. You can talk to a real person, free and in confidence.',
  },
};

/** When nothing matches, the screen offers this topic's first dua, Quran 28:24. */
export const NO_MATCH_TOPIC_ID = 'work';
