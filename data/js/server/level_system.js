/// <reference path="../definitions.d.ts" />
// @ts-check

const levelGumpScriptId = 2509;
const abilityBarScriptId = 2510;
const classesPerPage = 4;
const abilitiesPerPage = 4;
const professionsPerPage = 4;
const spellsPerPage = 6;
const rangerClassId = 4;

/** Load display and progression data from dfndata/race/classes.dfn. */
function GetClassProfile( classId )
{
	return {
		id: classId,
		name: String( GetLevelClassProperty( classId, "NAME" ) || ( "Class " + classId )),
		description: String( GetLevelClassProperty( classId, "DESCRIPTION" ) || "" ),
		primary: String( GetLevelClassProperty( classId, "PRIMARYSKILLS" ) || "None" ),
		core: String( GetLevelClassProperty( classId, "CORESKILLS" ) || "None" ),
		support: String( GetLevelClassProperty( classId, "SUPPORTSKILLS" ) || "None" ),
		healthPerLevel: Number( GetLevelClassProperty( classId, "HEALTHPERLEVEL" ) || 0 ),
		manaPerLevel: Number( GetLevelClassProperty( classId, "MANAPERLEVEL" ) || 0 ),
		staminaPerLevel: Number( GetLevelClassProperty( classId, "STAMINAPERLEVEL" ) || 0 ),
		primaryCap: Number( GetLevelClassProperty( classId, "PRIMARYCAP" ) || 0 ),
		coreCap: Number( GetLevelClassProperty( classId, "CORECAP" ) || 0 ),
		supportCap: Number( GetLevelClassProperty( classId, "SUPPORTCAP" ) || 0 ),
		otherCap: Number( GetLevelClassProperty( classId, "OTHERCAP" ) || 0 )
	};
}

/** Load one zero-based class ability entry from classes.dfn. */
function GetClassAbilityProfile( classId, abilityIndex )
{
	return {
		id: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ID" ) || 0 ),
		name: String( GetLevelClassAbilityProperty( classId, abilityIndex, "NAME" ) || ( "Ability " + abilityIndex )),
		description: String( GetLevelClassAbilityProperty( classId, abilityIndex, "DESCRIPTION" ) || "" ),
		action: String( GetLevelClassAbilityProperty( classId, abilityIndex, "ACTION" ) || "PASSIVE" ).toUpperCase(),
		value: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "VALUE" ) || 0 ),
		icon: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ICON" ) || 0 ),
		level: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "LEVEL" ) || 1 ),
		manaCost: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "MANACOST" ) || 0 ),
		staminaCost: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "STAMINACOST" ) || 0 ),
		cooldown: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "COOLDOWN" ) || 0 ),
		scriptId: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "SCRIPT" ) || 0 ),
		functionName: String( GetLevelClassAbilityProperty( classId, abilityIndex, "FUNCTION" ) || "UseClassAbility" )
	};
}

/** Load one crafting profession from dfndata/race/professions.dfn. */
function GetProfessionProfile( professionId )
{
	return {
		id: professionId,
		name: String( GetLevelProfessionProperty( professionId, "NAME" ) || ( "Profession " + professionId )),
		description: String( GetLevelProfessionProperty( professionId, "DESCRIPTION" ) || "" ),
		type: String( GetLevelProfessionProperty( professionId, "TYPE" ) || "CRAFTING" ),
		primary: Boolean( GetLevelProfessionProperty( professionId, "PRIMARY" )),
		skill: String( GetLevelProfessionProperty( professionId, "SKILL" ) || "Unknown" ),
		skillId: Number( GetLevelProfessionProperty( professionId, "SKILLID" ) || 0 ),
		startValue: Number( GetLevelProfessionProperty( professionId, "STARTVALUE" ) || 0 ),
		maxValue: Number( GetLevelProfessionProperty( professionId, "MAXVALUE" ) || 1000 ),
		experiencePerPoint: Number( GetLevelProfessionProperty( professionId, "EXPERIENCEPERPOINT" ) || 100 ),
		maxExperience: Number( GetLevelProfessionProperty( professionId, "MAXEXPERIENCE" ) || 0 )
	};
}

/** Load progression metadata for one spell cached from spells.dfn. */
function GetSpellProfile( spellId )
{
	return {
		id: spellId,
		name: String( GetSpellProperty( spellId, "NAME" ) || ( "Spell " + spellId )),
		skill: String( GetSpellProperty( spellId, "SKILL" ) || "MAGERY" ).toUpperCase(),
		level: Number( GetSpellProperty( spellId, "LEVEL" ) || 0 ),
		circle: Number( GetSpellProperty( spellId, "CIRCLE" ) || 0 ),
		mana: Number( GetSpellProperty( spellId, "MANA" ) || 0 ),
		lowSkill: Number( GetSpellProperty( spellId, "LOSKILL" ) || 0 ),
		highSkill: Number( GetSpellProperty( spellId, "HISKILL" ) || 0 ),
		enabled: Boolean( GetSpellProperty( spellId, "ENABLED" ))
	};
}

function GetClassSkillNames( classId )
{
	const profile = GetClassProfile( classId );
	const combined = profile.primary + "," + profile.core + "," + profile.support;
	const skills = combined.split( "," );
	for( let skillIndex = 0; skillIndex < skills.length; ++skillIndex )
		skills[skillIndex] = skills[skillIndex].trim().toUpperCase();
	return skills;
}

/** Return all level-gated spells whose casting skill belongs to this class. */
function GetClassSpellCatalog( classId )
{
	const allowedSkills = GetClassSkillNames( classId );
	const spells = [];
	const spellCount = GetSpellCount();
	for( let spellId = 1; spellId <= spellCount; ++spellId )
	{
		const requiredLevel = Number( GetSpellProperty( spellId, "LEVEL" ) || 0 );
		if( requiredLevel <= 0 )
			continue;
		const castingSkill = String( GetSpellProperty( spellId, "SKILL" ) || "" ).toUpperCase();
		if( allowedSkills.indexOf( castingSkill ) < 0 )
			continue;
		const spell = GetSpellProfile( spellId );
		if( spell.enabled && spell.name.length > 0 )
			spells.push( spell );
	}
	spells.sort( function( left, right )
	{
		if( left.skill != right.skill ) return left.id - right.id;
		if( left.level != right.level ) return left.level - right.level;
		return left.id - right.id;
	});
	return spells;
}

function GetSpellSchools( catalog )
{
	const schools = [];
	for( let spellIndex = 0; spellIndex < catalog.length; ++spellIndex )
	{
		if( schools.indexOf( catalog[spellIndex].skill ) < 0 )
			schools.push( catalog[spellIndex].skill );
	}
	return schools;
}

function FormatSpellSchoolName( school )
{
	if( school == "SPELLWEAVING" ) return "Spellweaving";
	if( school == "NINJITSU" ) return "Ninjitsu";
	if( school == "BUSHIDO" ) return "Bushido";
	if( school == "CHIVALRY" ) return "Chivalry";
	if( school == "NECROMANCY" ) return "Necromancy";
	if( school == "MYSTICISM" ) return "Mysticism";
	if( school == "MAGERY" ) return "Magery";
	return school.charAt( 0 ) + school.slice( 1 ).toLowerCase();
}

function GetLevelDifficultyPercent( levelDifference )
{
	if( levelDifference <= -5 ) return 0;
	if( levelDifference <= -2 ) return 50;
	if( levelDifference <= 2 ) return 100;
	if( levelDifference <= 4 ) return 125;
	return 150;
}

function GetLevelDifficultyColour( levelDifference )
{
	if( levelDifference <= -5 ) return 0x03B2; // Gray: trivial.
	if( levelDifference <= -2 ) return 0x003F; // Green: easier.
	if( levelDifference <= 2 ) return 0x0035; // Yellow: near-level.
	if( levelDifference <= 4 ) return 0x0090; // Orange: difficult.
	return 0x0022; // Red: much higher level.
}

/**
 * Apply level difficulty and party bonuses before the engine splits kill XP.
 * Other attached scripts may replace this formula through the same event.
 * @param {Character} killer
 * @param {Character} killed
 * @param {number} currentAmount
 * @param {number} partySize
 * @param {number} highestPartyLevel
 * @returns {number|null}
 */
function onKillExperience( killer, killed, currentAmount, partySize, highestPartyLevel )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( killer ) || !ValidateObject( killed ))
		return null;

	const npcLevel = killed.level;
	const difficultyPercent = npcLevel > 0 ? GetLevelDifficultyPercent( npcLevel - highestPartyLevel ) : 100;
	const difficultyAdjusted = Math.floor( currentAmount * difficultyPercent / 100 );
	const groupBonusPercent = 100 + Math.min( Math.max( partySize - 1, 0 ), 5 ) * 10;
	return Math.floor( difficultyAdjusted * groupBonusPercent / 100 );
}

/**
 * Add viewer-specific NPC level labels without hard-coding them in packet code.
 * @param {Character} viewer
 * @param {Character} target
 * @param {string} currentName
 * @param {number} currentColour
 * @returns {{name:string, colour:number}|null}
 */
function onNameDisplay( viewer, target, currentName, currentColour )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( viewer ) || !ValidateObject( target ) ||
		!target.npc || target.tamed || ValidateObject( target.owner ) || !target.vulnerable ||
		target.aitype == 4 || target.aitype == 7 || target.aitype == 17 )
		return null;

	const npcLevel = target.level;
	const viewerLevel = viewer.level;
	if( npcLevel <= 0 || viewerLevel <= 0 )
		return null;

	return {
		name: "[Level " + npcLevel + "] " + currentName,
		colour: GetLevelDifficultyColour( npcLevel - viewerLevel )
	};
}

/**
 * Enforce class and level equipment rules through the normal pre-equip hook.
 * Returning false makes the core bounce the item back to its previous holder.
 * @param {Character} pUser
 * @param {Item} item
 * @returns {boolean}
 */
function onEquipAttempt( pUser, item )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ) ||
		!ValidateObject( item ) || pUser.npc || pUser.isGM )
		return true;

	if( !CanLevelClassEquipItem( pUser.levelClass, item.id ))
	{
		if( pUser.socket != null )
			pUser.socket.SysMessage( "Your class cannot equip that item." );
		return false;
	}

	const levelRequired = Number( item.requiredLevel || item.GetTag( "levelRequired" ) || 0 );
	if( levelRequired > pUser.level )
	{
		if( pUser.socket != null )
			pUser.socket.SysMessage( "You must be level " + levelRequired + " to equip that item." );
		return false;
	}

	const classRequired = Number( item.GetTag( "classRequired" ) || 0 );
	let classMask = Number( item.levelClassMask || item.GetTag( "levelClassMask" ) || 0 ) >>> 0;
	if( classMask == 0 && classRequired > 0 && classRequired <= 31 )
		classMask = ( 1 << ( classRequired - 1 )) >>> 0;
	if( classMask > 0 )
	{
		const classId = pUser.levelClass;
		if( classId <= 0 || classId > 31 || (( classMask >>> 0 ) & ( 1 << ( classId - 1 ))) == 0 )
		{
			if( pUser.socket != null )
				pUser.socket.SysMessage( "Your class cannot equip that item." );
			return false;
		}
	}
	return true;
}

/**
 * Enforce level-system spell unlocks through the generic spell-access hook.
 * Wands retain their classic behavior and bypass class/level requirements.
 * @param {Character} caster
 * @param {number} spellId
 * @param {SpellCastType} spellType
 * @returns {boolean}
 */
function onSpellAccess( caster, spellId, spellType )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( caster ) ||
		caster.npc || caster.isGM || spellType == SPELLCAST_WAND )
		return true;

	const spell = GetSpellProfile( spellId );
	if( spell.level <= 0 )
		return true;

	if( GetClassSkillNames( caster.levelClass ).indexOf( spell.skill ) < 0 )
	{
		if( caster.socket != null )
			caster.socket.SysMessage( "Your class cannot cast that spell." );
		return false;
	}

	if( caster.level < spell.level )
	{
		if( caster.socket != null )
			caster.socket.SysMessage( "That spell unlocks at level " + spell.level + "." );
		return false;
	}
	return true;
}

/** Refresh level UI owned by other scripts after progression changes. */
function onLevelChange( pUser, oldLevel, newLevel, sourceType, source )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ) || newLevel == oldLevel )
		return;
	TriggerEvent( abilityBarScriptId, "RestoreAbilityBar", pUser );
}

/** Replace the OSI skill window with the level progression window. */
function onSkillGump( pUser )
{
	if( !GetServerSetting( "LevelSystemEnabled" ))
		return true;
	DisplayLevelSystem( pUser );
	return false;
}

/** Called by the global login script after the class-system trigger is attached. */
function ShowLevelSystemOnLogin( pUser )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ))
		return;
	if( pUser.levelClass == 0 )
	{
		TriggerEvent( abilityBarScriptId, "SuspendAbilityBar", pUser );
		DisplayClassSelectionGump( pUser, 0 );
	}
	else
	{
		TriggerEvent( abilityBarScriptId, "RestoreAbilityBar", pUser );
	}
}

/** @param {Character} pUser */
function DisplayLevelSystem( pUser )
{
	if( !ValidateObject( pUser ) || pUser.socket == null )
		return;
	if( pUser.levelClass == 0 )
		DisplayClassSelectionGump( pUser, 0 );
	else
		DisplayLevelGump( pUser );
}

/** @param {Character} pUser @param {number} page */
function DisplayClassSelectionGump( pUser, page )
{
	const pSocket = pUser.socket;
	if( pSocket == null )
		return;

	const classCount = GetLevelClassCount();
	const pageCount = Math.max( 1, Math.ceil( classCount / classesPerPage ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	pUser.SetTempTag( "levelClassPage", page );
	pSocket.CloseGump( levelGumpScriptId + 0xffff, 0 );

	const classGump = new Gump();
	classGump.AddPage( 0 );
	classGump.AddBackground( 0, 0, 560, 430, 5054 );
	classGump.AddCheckerTrans( 12, 12, 536, 406 );
	classGump.AddButton( 522, 12, 4017, 4018, 1, 0, 0 );
	classGump.AddHTMLGump( 20, 16, 510, 30, false, false, "<CENTER><BASEFONT COLOR=#E8C96B>Choose Your Class</BASEFONT></CENTER>" );
	classGump.AddHTMLGump( 28, 50, 500, 42, false, false, "<CENTER><BASEFONT COLOR=#C0C0C0>Your class controls skill growth, resources, and equipment. The choice is permanent unless reset by a GM.</BASEFONT></CENTER>" );

	const firstClass = page * classesPerPage + 1;
	const lastClass = Math.min( classCount, firstClass + classesPerPage - 1 );
	let y = 95;
	for( let classId = firstClass; classId <= lastClass; ++classId )
	{
		AddClassChoice( classGump, y, GetClassProfile( classId ));
		y += 73;
	}

	if( page > 0 )
	{
		classGump.AddButton( 30, 395, 4014, 4016, 1, 0, 9001 );
		classGump.AddText( 62, 396, 1152, "Previous" );
	}
	if( page + 1 < pageCount )
	{
		classGump.AddButton( 445, 395, 4005, 4007, 1, 0, 9002 );
		classGump.AddText( 475, 396, 1152, "Next" );
	}
	classGump.Send( pSocket );
	classGump.Free();
}

/** @param {Gump} classGump @param {number} y @param {{id:number,name:string,description:string}} profile */
function AddClassChoice( classGump, y, profile )
{
	classGump.AddBackground( 24, y, 512, 66, 3000 );
	classGump.AddButton( 38, y + 18, 4005, 4007, 1, 0, 1000 + profile.id );
	classGump.AddText( 72, y + 8, 68, profile.name );
	classGump.AddHTMLGump( 72, y + 29, 445, 30, false, false, "<BASEFONT COLOR=#202020>" + profile.description + "</BASEFONT>" );
}

/** @param {Character} pUser */
function DisplayLevelGump( pUser )
{
	if( !ValidateObject( pUser ) || pUser.socket == null )
		return;

	const pSocket = pUser.socket;
	const levelCap = Number( GetServerSetting( "LevelCap" ));
	const baseExperience = Number( GetServerSetting( "LevelBaseExperience" ));
	const level = pUser.level;
	const totalExperience = pUser.experience;
	const levelStartExperience = baseExperience * ( level - 1 ) * level / 2;
	const levelCost = baseExperience * level;
	const levelProgress = Math.max( 0, totalExperience - levelStartExperience );
	const progressPercent = level >= levelCap ? 100 : Math.min( 100, Math.floor(( levelProgress / levelCost ) * 100 ));
	const profile = GetClassProfile( pUser.levelClass );
	const hasSpellProgression = GetClassSpellCatalog( pUser.levelClass ).length > 0;
	const resourceGrowth = "+" + profile.healthPerLevel + " health, +" + profile.manaPerLevel + " mana, +" + profile.staminaPerLevel + " stamina per level";
	const descriptionHeight = EstimateWrappedHeight( profile.description, 68, 18, 30 );
	const skillRows = [
		{ label: "Primary", cap: profile.primaryCap, skills: profile.primary, height: 0 },
		{ label: "Core", cap: profile.coreCap, skills: profile.core, height: 0 },
		{ label: "Support", cap: profile.supportCap, skills: profile.support, height: 0 }
	];
	for( let rowIndex = 0; rowIndex < skillRows.length; ++rowIndex )
	{
		const row = skillRows[rowIndex];
		row.height = EstimateWrappedHeight( row.label + " (" + row.cap + "%): " + row.skills, 54, 18, 26 );
	}

	const profileTop = 137;
	const descriptionTop = 169;
	let skillTop = descriptionTop + descriptionHeight + 4;
	let profileContentHeight = skillTop;
	for( let rowIndex = 0; rowIndex < skillRows.length; ++rowIndex )
		profileContentHeight += skillRows[rowIndex].height;
	const resourceTop = profileContentHeight + 4;
	const profileBottom = resourceTop + 28;
	const attributesTop = profileBottom + 13;
	const attributesHeight = 105;
	const resourcesTop = attributesTop + attributesHeight + 8;
	const resourcesHeight = 105;
	const actionsTop = resourcesTop + resourcesHeight + 8;
	const actionsHeight = hasSpellProgression ? 76 : 44;
	const footerTop = actionsTop + actionsHeight + 12;
	const gumpHeight = footerTop + 46;
	const hasPoints = pUser.unspentStatPoints > 0;
	const permanentStatTotal = pUser.actualStrength + pUser.actualDexterity + pUser.actualIntelligence;
	const canIncreaseAttribute = hasPoints && permanentStatTotal < Number( GetServerSetting( "StatCap" ));

	pSocket.CloseGump( levelGumpScriptId + 0xffff, 0 );
	const levelGump = new Gump();
	levelGump.AddPage( 0 );
	levelGump.AddBackground( 0, 0, 560, gumpHeight, 5054 );
	levelGump.AddCheckerTrans( 12, 12, 536, gumpHeight - 24 );
	levelGump.AddButton( 522, 12, 4017, 4018, 1, 0, 0 );
	levelGump.AddHTMLGump( 20, 16, 510, 30, false, false, "<CENTER><BASEFONT COLOR=#E8C96B>" + profile.name + " Progression</BASEFONT></CENTER>" );
	levelGump.AddText( 30, 55, 1152, "Level" );
	levelGump.AddText( 125, 55, 88, level + " / " + levelCap );
	levelGump.AddText( 290, 55, 1152, "Progression Points" );
	levelGump.AddText( 445, 55, 88, pUser.unspentStatPoints.toString() );
	levelGump.AddText( 30, 80, 1152, "Total Experience" );
	levelGump.AddText( 175, 80, 88, totalExperience.toString() );
	levelGump.AddText( 30, 105, 1152, level >= levelCap ? "Maximum level reached" : "Level progress: " + levelProgress + " / " + levelCost + " (" + progressPercent + "%)" );

	levelGump.AddBackground( 25, profileTop, 510, profileBottom - profileTop, 3000 );
	levelGump.AddText( 40, 145, 68, "Class Profile" );
	levelGump.AddHTMLGump( 40, descriptionTop, 475, descriptionHeight, false, false, "<BASEFONT COLOR=#202020>" + profile.description + "</BASEFONT>" );
	for( let rowIndex = 0; rowIndex < skillRows.length; ++rowIndex )
	{
		const row = skillRows[rowIndex];
		levelGump.AddHTMLGump( 40, skillTop, 475, row.height, false, false, "<BASEFONT COLOR=#202020>" + row.label + " (" + row.cap + "%): " + row.skills + "</BASEFONT>" );
		skillTop += row.height;
	}
	levelGump.AddText( 40, resourceTop, 0, resourceGrowth );

	levelGump.AddBackground( 25, attributesTop, 510, attributesHeight, 3000 );
	levelGump.AddText( 40, attributesTop + 8, 68, "Attributes" );
	AddStatRow( levelGump, 40, attributesTop + 38, "Strength", pUser.actualStrength, 1, canIncreaseAttribute );
	AddStatRow( levelGump, 40, attributesTop + 68, "Dexterity", pUser.actualDexterity, 2, canIncreaseAttribute );
	AddStatRow( levelGump, 290, attributesTop + 38, "Intelligence", pUser.actualIntelligence, 3, canIncreaseAttribute );

	levelGump.AddBackground( 25, resourcesTop, 510, resourcesHeight, 3000 );
	levelGump.AddText( 40, resourcesTop + 8, 68, "Maximum Resources (+1 per point)" );
	AddStatRow( levelGump, 40, resourcesTop + 38, "Health", pUser.maxhp, 4, hasPoints );
	AddStatRow( levelGump, 40, resourcesTop + 68, "Stamina", pUser.maxstamina, 5, hasPoints );
	AddStatRow( levelGump, 290, resourcesTop + 38, "Mana", pUser.maxmana, 6, hasPoints );

	levelGump.AddBackground( 25, actionsTop, 510, actionsHeight, 3000 );
	levelGump.AddButton( 40, actionsTop + 10, 4005, 4007, 1, 0, 50 );
	levelGump.AddText( 72, actionsTop + 10, 0, "Class Abilities" );
	levelGump.AddButton( 205, actionsTop + 10, 4005, 4007, 1, 0, 52 );
	levelGump.AddText( 237, actionsTop + 10, 0, pUser.GetTag( "levelAbilityBarEnabled" ) ? "Hide Ability Bar" : "Ability Bar" );
	if( GetServerSetting( "LevelSystemCrafting" ))
	{
		levelGump.AddButton( 390, actionsTop + 10, 4005, 4007, 1, 0, 51 );
		levelGump.AddText( 422, actionsTop + 10, 0, "Professions" );
	}
	if( hasSpellProgression )
	{
		levelGump.AddButton( 40, actionsTop + 42, 4005, 4007, 1, 0, 53 );
		levelGump.AddText( 72, actionsTop + 42, 0, "Spell Progression" );
	}
	levelGump.AddHTMLGump( 25, footerTop, 510, 24, false, false, "<CENTER><BASEFONT COLOR=#C0C0C0>Non-profession Other skills cap at " + profile.otherCap + "% for this class.</BASEFONT></CENTER>" );
	levelGump.Send( pSocket );
	levelGump.Free();
}

/** Estimate enough vertical space for wrapped ClassicUO gump text. */
function EstimateWrappedHeight( text, charactersPerLine, lineHeight, minimumHeight )
{
	return Math.max( minimumHeight, Math.ceil( Math.max( 1, String( text ).length ) / charactersPerLine ) * lineHeight );
}

/** @param {Gump} levelGump @param {number} x @param {number} y @param {string} name @param {number} value @param {number} buttonId @param {boolean} canIncrease */
function AddStatRow( levelGump, x, y, name, value, buttonId, canIncrease )
{
	levelGump.AddText( x, y, 0, name );
	levelGump.AddText( x + 105, y, 88, value.toString() );
	if( canIncrease )
		levelGump.AddButton( x + 145, y, 4005, 4007, 1, 0, buttonId );
}

/** @param {Character} pUser @param {number} page */
function DisplayClassAbilityGump( pUser, page )
{
	if( !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 )
		return;

	const pSocket = pUser.socket;
	const profile = GetClassProfile( pUser.levelClass );
	const abilityCount = GetLevelClassAbilityCount( pUser.levelClass );
	const pageCount = Math.max( 1, Math.ceil( abilityCount / abilitiesPerPage ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	pUser.SetTempTag( "levelAbilityPage", page );
	pSocket.CloseGump( levelGumpScriptId + 0xffff, 0 );

	const abilityGump = new Gump();
	abilityGump.AddPage( 0 );
	abilityGump.AddBackground( 0, 0, 560, 490, 5054 );
	abilityGump.AddCheckerTrans( 12, 12, 536, 466 );
	abilityGump.AddButton( 522, 12, 4017, 4018, 1, 0, 0 );
	abilityGump.AddHTMLGump( 20, 16, 510, 30, false, false, "<CENTER><BASEFONT COLOR=#E8C96B>" + profile.name + " Abilities</BASEFONT></CENTER>" );
	abilityGump.AddHTMLGump( 30, 45, 500, 24, false, false, "<CENTER><BASEFONT COLOR=#C0C0C0>Level " + pUser.level + " - abilities unlock automatically as you level.</BASEFONT></CENTER>" );

	const firstAbility = page * abilitiesPerPage;
	const lastAbility = Math.min( abilityCount, firstAbility + abilitiesPerPage );
	let y = 72;
	for( let abilityIndex = firstAbility; abilityIndex < lastAbility; ++abilityIndex )
	{
		const ability = GetClassAbilityProfile( pUser.levelClass, abilityIndex );
		const unlocked = pUser.level >= ability.level;
		const cooldownRemaining = GetClassAbilityCooldownRemaining( pUser, ability );
		abilityGump.AddBackground( 25, y, 510, 82, 3000 );
		if( unlocked && ability.action != "PASSIVE" && cooldownRemaining == 0 )
			abilityGump.AddButton( 38, y + 25, 4005, 4007, 1, 0, 10000 + abilityIndex );
		abilityGump.AddText( 72, y + 7, 68, ability.name );
		abilityGump.AddText( 410, y + 7, unlocked ? ( cooldownRemaining > 0 ? 53 : 68 ) : 33,
			unlocked ? ( ability.action == "PASSIVE" ? "Passive" : ( cooldownRemaining > 0 ? cooldownRemaining + "s" : "Ready" )) : "Level " + ability.level );
		abilityGump.AddHTMLGump( 72, y + 29, 445, 30, false, false, "<BASEFONT COLOR=#202020>" + ability.description + "</BASEFONT>" );
		abilityGump.AddText( 72, y + 58, 0, GetClassAbilityCostText( ability ));
		y += 89;
	}

	abilityGump.AddButton( 230, 449, 4014, 4016, 1, 0, 60 );
	abilityGump.AddText( 262, 450, 1152, "Back" );
	abilityGump.AddButton( 325, 449, 4005, 4007, 1, 0, 61 );
	abilityGump.AddText( 357, 450, 1152, "Bar Setup" );
	if( page > 0 )
	{
		abilityGump.AddButton( 30, 449, 4014, 4016, 1, 0, 9101 );
		abilityGump.AddText( 62, 450, 1152, "Previous" );
	}
	if( page + 1 < pageCount )
	{
		abilityGump.AddButton( 445, 449, 4005, 4007, 1, 0, 9102 );
		abilityGump.AddText( 475, 450, 1152, "Next" );
	}
	abilityGump.Send( pSocket );
	abilityGump.Free();
}

function GetClassAbilityCostText( ability )
{
	const parts = [];
	if( ability.manaCost > 0 )
		parts.push( ability.manaCost + " mana" );
	if( ability.staminaCost > 0 )
		parts.push( ability.staminaCost + " stamina" );
	if( ability.cooldown > 0 )
		parts.push( ability.cooldown + "s cooldown" );
	return parts.length > 0 ? parts.join( " - " ) : "No resource cost";
}

function GetClassAbilityCooldownRemaining( pUser, ability )
{
	const cooldownTag = "levelAbilityCooldown_" + ability.id;
	const expiresAt = Number( pUser.GetTag( cooldownTag ) || 0 );
	const remaining = Math.max( 0, Math.ceil(( expiresAt - GetCurrentClock() ) / 1000 ));
	if( expiresAt > 0 && remaining == 0 )
		pUser.SetTag( cooldownTag, null );
	return remaining;
}

function GetProfessionRank( proficiency, maximum )
{
	if( maximum <= 0 )
		return "Untrained";
	const percent = proficiency / maximum;
	if( percent >= 1 ) return "Grandmaster";
	if( percent >= 0.75 ) return "Artisan";
	if( percent >= 0.50 ) return "Expert";
	if( percent >= 0.25 ) return "Journeyman";
	return "Apprentice";
}

/** @param {Character} pUser @param {number} page */
function DisplayProfessionGump( pUser, page )
{
	if( !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 )
		return;

	const pSocket = pUser.socket;
	if( !GetServerSetting( "LevelSystemCrafting" ))
	{
		pSocket.SysMessage( "Level-system professions are disabled." );
		DisplayLevelGump( pUser );
		return;
	}

	const professionCount = GetLevelProfessionCount();
	const pageCount = Math.max( 1, Math.ceil( professionCount / professionsPerPage ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	pUser.SetTempTag( "levelProfessionPage", page );
	pSocket.CloseGump( levelGumpScriptId + 0xffff, 0 );

	const learnedCount = pUser.GetProfessionCount();
	let primaryLearned = 0;
	let secondaryLearned = 0;
	for( let professionId = 1; professionId <= professionCount; ++professionId )
	{
		if( pUser.HasProfession( professionId ))
		{
			if( GetProfessionProfile( professionId ).primary )
				primaryLearned++;
			else
				secondaryLearned++;
		}
	}
	const slotLimit = Number( GetServerSetting( "MaxPrimaryProfessions" ));
	const unlimited = Boolean( GetServerSetting( "AllowAllProfessions" ));
	const primarySlotsAvailable = unlimited || primaryLearned < slotLimit;
	const slotText = unlimited ? learnedCount + " learned - unlimited professions enabled" :
		primaryLearned + " / " + slotLimit + " primary - " + secondaryLearned + " secondary - a GM is required to unlearn";

	const professionGump = new Gump();
	professionGump.AddPage( 0 );
	professionGump.AddBackground( 0, 0, 560, 490, 5054 );
	professionGump.AddCheckerTrans( 12, 12, 536, 466 );
	professionGump.AddButton( 522, 12, 4017, 4018, 1, 0, 0 );
	professionGump.AddHTMLGump( 20, 16, 510, 30, false, false, "<CENTER><BASEFONT COLOR=#E8C96B>Professions</BASEFONT></CENTER>" );
	professionGump.AddHTMLGump( 30, 45, 500, 24, false, false, "<CENTER><BASEFONT COLOR=#C0C0C0>" + slotText + "</BASEFONT></CENTER>" );

	const firstProfession = page * professionsPerPage + 1;
	const lastProfession = Math.min( professionCount, firstProfession + professionsPerPage - 1 );
	let y = 72;
	for( let professionId = firstProfession; professionId <= lastProfession; ++professionId )
	{
		const profile = GetProfessionProfile( professionId );
		const learned = pUser.HasProfession( professionId );
		const canLearn = !profile.primary || primarySlotsAvailable;
		const proficiency = learned ? pUser.GetProfessionProficiency( professionId ) : profile.startValue;
		const displayedValue = ( proficiency / 10 ).toFixed( 1 ) + " / " + ( profile.maxValue / 10 ).toFixed( 1 );
		professionGump.AddBackground( 25, y, 510, 82, 3000 );
		if( !learned && canLearn )
			professionGump.AddButton( 38, y + 25, 4005, 4007, 1, 0, 20000 + professionId );
		professionGump.AddText( 72, y + 7, 68, profile.name );
		professionGump.AddText( 355, y + 7, learned ? 68 : ( canLearn ? 88 : 33 ),
			learned ? displayedValue : ( canLearn ? "Learn" : "Primary slots full" ));
		professionGump.AddHTMLGump( 72, y + 29, 445, 30, false, false, "<BASEFONT COLOR=#202020>" + profile.description + "</BASEFONT>" );
		const typeLabel = profile.primary ? profile.type.charAt( 0 ) + profile.type.slice( 1 ).toLowerCase() : "Secondary";
		professionGump.AddText( 72, y + 58, 0, learned ? GetProfessionRank( proficiency, profile.maxValue ) + " - " + profile.skill : typeLabel + " skill: " + profile.skill );
		y += 89;
	}

	professionGump.AddButton( 230, 449, 4014, 4016, 1, 0, 60 );
	professionGump.AddText( 262, 450, 1152, "Back" );
	if( page > 0 )
	{
		professionGump.AddButton( 30, 449, 4014, 4016, 1, 0, 9201 );
		professionGump.AddText( 62, 450, 1152, "Previous" );
	}
	if( page + 1 < pageCount )
	{
		professionGump.AddButton( 445, 449, 4005, 4007, 1, 0, 9202 );
		professionGump.AddText( 475, 450, 1152, "Next" );
	}
	professionGump.Send( pSocket );
	professionGump.Free();
}

/** Display known, available and upcoming spells for one class spell school. */
function DisplaySpellProgressionGump( pUser, schoolIndex, page )
{
	if( !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 )
		return;
	const pSocket = pUser.socket;
	const profile = GetClassProfile( pUser.levelClass );
	const catalog = GetClassSpellCatalog( pUser.levelClass );
	const schools = GetSpellSchools( catalog );
	if( schools.length == 0 )
	{
		pSocket.SysMessage( "Your class has no level-gated spell schools." );
		DisplayLevelGump( pUser );
		return;
	}

	schoolIndex = Math.max( 0, Math.min( schoolIndex, schools.length - 1 ));
	const school = schools[schoolIndex];
	const schoolSpells = [];
	for( let spellIndex = 0; spellIndex < catalog.length; ++spellIndex )
	{
		if( catalog[spellIndex].skill == school )
			schoolSpells.push( catalog[spellIndex] );
	}
	const pageCount = Math.max( 1, Math.ceil( schoolSpells.length / spellsPerPage ));
	page = Math.max( 0, Math.min( page, pageCount - 1 ));
	pUser.SetTempTag( "levelSpellSchool", schoolIndex );
	pUser.SetTempTag( "levelSpellPage", page );
	pSocket.CloseGump( levelGumpScriptId + 0xffff, 0 );

	const spellGump = new Gump();
	spellGump.AddPage( 0 );
	spellGump.AddBackground( 0, 0, 560, 500, 5054 );
	spellGump.AddCheckerTrans( 12, 12, 536, 476 );
	spellGump.AddButton( 522, 12, 4017, 4018, 1, 0, 0 );
	spellGump.AddHTMLGump( 20, 16, 510, 30, false, false,
		"<CENTER><BASEFONT COLOR=#E8C96B>" + profile.name + " Spells - " + FormatSpellSchoolName( school ) + "</BASEFONT></CENTER>" );
	spellGump.AddHTMLGump( 30, 45, 500, 24, false, false,
		"<CENTER><BASEFONT COLOR=#C0C0C0>Known means the spell is present in a carried spellbook.</BASEFONT></CENTER>" );

	const firstSpell = page * spellsPerPage;
	const lastSpell = Math.min( schoolSpells.length, firstSpell + spellsPerPage );
	let y = 72;
	for( let spellIndex = firstSpell; spellIndex < lastSpell; ++spellIndex )
	{
		const spell = schoolSpells[spellIndex];
		const unlocked = pUser.level >= spell.level;
		const known = pUser.HasSpell( spell.id );
		let status = "Unlocks at level " + spell.level;
		let statusHue = 33;
		if( unlocked && known )
		{
			status = "Known";
			statusHue = 68;
		}
		else if( unlocked )
		{
			status = "Unlocked - missing scroll";
			statusHue = 88;
		}

		spellGump.AddBackground( 25, y, 510, 56, 3000 );
		spellGump.AddText( 40, y + 6, unlocked ? 68 : 33, spell.name );
		spellGump.AddText( 335, y + 6, statusHue, status );
		const skillRange = ( spell.lowSkill / 10 ).toFixed( 1 ) + "-" + ( spell.highSkill / 10 ).toFixed( 1 );
		spellGump.AddText( 40, y + 31, 0, "Level " + spell.level + "  |  " + spell.mana + " mana  |  " + FormatSpellSchoolName( school ) + " " + skillRange );
		y += 61;
	}

	spellGump.AddButton( 230, 459, 4014, 4016, 1, 0, 60 );
	spellGump.AddText( 262, 460, 1152, "Back" );
	if( page > 0 )
	{
		spellGump.AddButton( 25, 459, 4014, 4016, 1, 0, 9301 );
		spellGump.AddText( 57, 460, 1152, "Previous" );
	}
	if( page + 1 < pageCount )
	{
		spellGump.AddButton( 455, 459, 4005, 4007, 1, 0, 9302 );
		spellGump.AddText( 487, 460, 1152, "Next" );
	}
	if( schools.length > 1 )
	{
		spellGump.AddButton( 125, 459, 4014, 4016, 1, 0, 9303 );
		spellGump.AddText( 157, 460, 1152, "School" );
		spellGump.AddButton( 350, 459, 4005, 4007, 1, 0, 9304 );
		spellGump.AddText( 382, 460, 1152, "School" );
	}
	spellGump.Send( pSocket );
	spellGump.Free();
}

/** Validate and dispatch one unlocked class ability. */
function ActivateClassAbility( pUser, abilityIndex )
{
	if( !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 || pUser.dead )
		return false;
	if( abilityIndex < 0 || abilityIndex >= GetLevelClassAbilityCount( pUser.levelClass ))
		return false;

	const ability = GetClassAbilityProfile( pUser.levelClass, abilityIndex );
	if( pUser.level < ability.level )
	{
		pUser.socket.SysMessage( ability.name + " unlocks at level " + ability.level + "." );
		return false;
	}
	const cooldownRemaining = GetClassAbilityCooldownRemaining( pUser, ability );
	if( cooldownRemaining > 0 )
	{
		pUser.socket.SysMessage( ability.name + " is available in " + cooldownRemaining + " second(s)." );
		return false;
	}
	if( pUser.mana < ability.manaCost )
	{
		pUser.socket.SysMessage( "You need " + ability.manaCost + " mana to use " + ability.name + "." );
		return false;
	}
	if( pUser.stamina < ability.staminaCost )
	{
		pUser.socket.SysMessage( "You need " + ability.staminaCost + " stamina to use " + ability.name + "." );
		return false;
	}

	let succeeded = false;
	switch( ability.action )
	{
		case "RESTOREHEALTH":
			if( pUser.health < pUser.maxhp && ability.value > 0 )
			{
				pUser.health = Math.min( pUser.maxhp, pUser.health + ability.value );
				pUser.UpdateStats( 0 );
				succeeded = true;
			}
			break;
		case "RESTOREMANA":
			if( pUser.mana < pUser.maxmana && ability.value > 0 )
			{
				pUser.mana = Math.min( pUser.maxmana, pUser.mana + ability.value );
				pUser.UpdateStats( 1 );
				succeeded = true;
			}
			break;
		case "RESTORESTAMINA":
			if( pUser.stamina < pUser.maxstamina && ability.value > 0 )
			{
				pUser.stamina = Math.min( pUser.maxstamina, pUser.stamina + ability.value );
				pUser.UpdateStats( 2 );
				succeeded = true;
			}
			break;
		case "SPELL":
			// Class spell abilities are normal character casts, never stale scroll/wand casts.
			pUser.socket.currentSpellType = 0;
			succeeded = pUser.CastSpell( ability.value ) !== false;
			break;
		case "SCRIPT":
			if( ability.scriptId > 0 && ability.functionName.length > 0 )
			{
				const scriptResult = TriggerEvent( ability.scriptId, ability.functionName, pUser, ability.id, ability.value );
				// Targeted scripted abilities can defer their cost and cooldown until
				// their target callback succeeds. The callback commits by ability id.
				if( scriptResult === "DEFERRED" )
					return true;
				succeeded = scriptResult === true;
			}
			break;
		case "PASSIVE":
			pUser.socket.SysMessage( ability.name + " is a passive ability." );
			return false;
		default:
			pUser.socket.SysMessage( "Unknown class ability action: " + ability.action );
			return false;
	}

	if( !succeeded )
	{
		if( ability.action == "RESTOREHEALTH" || ability.action == "RESTOREMANA" || ability.action == "RESTORESTAMINA" )
			pUser.socket.SysMessage( ability.name + " is not needed right now." );
		return false;
	}

	pUser.mana -= ability.manaCost;
	pUser.stamina -= ability.staminaCost;
	if( ability.manaCost > 0 )
		pUser.UpdateStats( 1 );
	if( ability.staminaCost > 0 )
		pUser.UpdateStats( 2 );
	if( ability.cooldown > 0 )
		pUser.SetTag( "levelAbilityCooldown_" + ability.id, ( GetCurrentClock() + ability.cooldown * 1000 ).toString() );
	pUser.socket.SysMessage( "You use " + ability.name + "." );
	if( pUser.GetTag( "levelAbilityBarEnabled" ))
		TriggerEvent( abilityBarScriptId, "DisplayAbilityBar", pUser );
	return true;
}

/**
 * Complete a targeted SCRIPT ability after its callback has validated a target.
 * The initial activation already checked these values, but they are rechecked
 * because mana, stamina, class, level, or cooldown may change while targeting.
 */
function CommitDeferredClassAbility( pUser, abilityId )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ) || pUser.socket == null ||
		pUser.levelClass == 0 || pUser.dead )
		return false;

	let ability = null;
	const abilityCount = GetLevelClassAbilityCount( pUser.levelClass );
	for( let abilityIndex = 0; abilityIndex < abilityCount; ++abilityIndex )
	{
		const candidate = GetClassAbilityProfile( pUser.levelClass, abilityIndex );
		if( candidate.id == abilityId )
		{
			ability = candidate;
			break;
		}
	}
	if( ability == null || ability.action != "SCRIPT" || pUser.level < ability.level )
		return false;

	const cooldownRemaining = GetClassAbilityCooldownRemaining( pUser, ability );
	if( cooldownRemaining > 0 )
	{
		pUser.socket.SysMessage( ability.name + " is available in " + cooldownRemaining + " second(s)." );
		return false;
	}
	if( pUser.mana < ability.manaCost )
	{
		pUser.socket.SysMessage( "You need " + ability.manaCost + " mana to use " + ability.name + "." );
		return false;
	}
	if( pUser.stamina < ability.staminaCost )
	{
		pUser.socket.SysMessage( "You need " + ability.staminaCost + " stamina to use " + ability.name + "." );
		return false;
	}

	pUser.mana -= ability.manaCost;
	pUser.stamina -= ability.staminaCost;
	if( ability.manaCost > 0 )
		pUser.UpdateStats( 1 );
	if( ability.staminaCost > 0 )
		pUser.UpdateStats( 2 );
	if( ability.cooldown > 0 )
		pUser.SetTag( "levelAbilityCooldown_" + ability.id, ( GetCurrentClock() + ability.cooldown * 1000 ).toString() );
	pUser.socket.SysMessage( "You use " + ability.name + "." );
	if( pUser.GetTag( "levelAbilityBarEnabled" ))
		TriggerEvent( abilityBarScriptId, "DisplayAbilityBar", pUser );
	return true;
}

/** @type { ( socket: Socket, button: number, gumpData: GumpData ) => void } */
function onGumpPress( pSocket, buttonId, gumpData )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || pSocket == null )
		return;
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser ))
		return;

	if( buttonId == 50 )
	{
		DisplayClassAbilityGump( pUser, 0 );
		return;
	}
	if( buttonId == 51 )
	{
		DisplayProfessionGump( pUser, 0 );
		return;
	}
	if( buttonId == 52 )
	{
		TriggerEvent( abilityBarScriptId, "ToggleAbilityBar", pUser );
		DisplayLevelGump( pUser );
		return;
	}
	if( buttonId == 53 )
	{
		DisplaySpellProgressionGump( pUser, 0, 0 );
		return;
	}
	if( buttonId == 60 )
	{
		DisplayLevelGump( pUser );
		return;
	}
	if( buttonId == 61 )
	{
		TriggerEvent( 2511, "DisplayAbilityBarConfig", pUser, 0 );
		return;
	}
	if( buttonId == 9101 || buttonId == 9102 )
	{
		const currentPage = Number( pUser.GetTempTag( "levelAbilityPage" ) || 0 );
		DisplayClassAbilityGump( pUser, currentPage + ( buttonId == 9101 ? -1 : 1 ));
		return;
	}
	if( buttonId == 9201 || buttonId == 9202 )
	{
		const currentPage = Number( pUser.GetTempTag( "levelProfessionPage" ) || 0 );
		DisplayProfessionGump( pUser, currentPage + ( buttonId == 9201 ? -1 : 1 ));
		return;
	}
	if( buttonId == 9301 || buttonId == 9302 )
	{
		const schoolIndex = Number( pUser.GetTempTag( "levelSpellSchool" ) || 0 );
		const currentPage = Number( pUser.GetTempTag( "levelSpellPage" ) || 0 );
		DisplaySpellProgressionGump( pUser, schoolIndex, currentPage + ( buttonId == 9301 ? -1 : 1 ));
		return;
	}
	if( buttonId == 9303 || buttonId == 9304 )
	{
		const catalog = GetClassSpellCatalog( pUser.levelClass );
		const schools = GetSpellSchools( catalog );
		let schoolIndex = Number( pUser.GetTempTag( "levelSpellSchool" ) || 0 );
		if( schools.length > 0 )
			schoolIndex = ( schoolIndex + ( buttonId == 9303 ? schools.length - 1 : 1 )) % schools.length;
		DisplaySpellProgressionGump( pUser, schoolIndex, 0 );
		return;
	}
	if( buttonId >= 20001 && buttonId <= 20255 )
	{
		const professionId = buttonId - 20000;
		const profile = GetProfessionProfile( professionId );
		if( pUser.LearnProfession( professionId ))
			pSocket.SysMessage( "You have learned the " + profile.name + " profession." );
		else
			pSocket.SysMessage( "You cannot learn another profession." );
		DisplayProfessionGump( pUser, Number( pUser.GetTempTag( "levelProfessionPage" ) || 0 ));
		return;
	}
	if( buttonId >= 10000 && buttonId < 10000 + GetLevelClassAbilityCount( pUser.levelClass ))
	{
		const abilityIndex = buttonId - 10000;
		if( !ActivateClassAbility( pUser, abilityIndex ))
			DisplayClassAbilityGump( pUser, Number( pUser.GetTempTag( "levelAbilityPage" ) || 0 ));
		return;
	}

	if( buttonId == 9001 || buttonId == 9002 )
	{
		const currentPage = Number( pUser.GetTempTag( "levelClassPage" ) || 0 );
		DisplayClassSelectionGump( pUser, currentPage + ( buttonId == 9001 ? -1 : 1 ));
		return;
	}

	if( buttonId >= 1001 && buttonId <= 1255 )
	{
		const classId = buttonId - 1000;
		const profile = GetClassProfile( classId );
		if( pUser.SetLevelClass( classId ))
		{
			pSocket.SysMessage( "You are now a " + profile.name + "." );
			TriggerEvent( abilityBarScriptId, "RestoreAbilityBar", pUser );
			DisplayLevelGump( pUser );
		}
		else
		{
			pSocket.SysMessage( "Your class could not be changed." );
			DisplayLevelSystem( pUser );
		}
		return;
	}

	if( buttonId >= 1 && buttonId <= 6 )
	{
		if( !pUser.SpendLevelStatPoint( buttonId - 1 ))
			pSocket.SysMessage( buttonId <= 3 ? "That attribute cannot be increased." : "That maximum resource cannot be increased." );
		DisplayLevelGump( pUser );
	}
}

/**
 * Apply Ranger level progression after the core calculates the classic
 * control chance. Returning null leaves the current result unchanged.
 * @param {Character} controller
 * @param {Character} pet
 * @param {PetCommandType} commandType
 * @param {number} currentChance
 * @returns {number | null}
 */
function onPetControlChance( controller, pet, commandType, currentChance )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( controller ) ||
		!ValidateObject( pet ) || controller.npc || controller.levelClass != rangerClassId )
		return null;

	// Summoned creatures and naturally easy pets keep their guaranteed result.
	if( pet.isDispellable || currentChance >= 1000 )
		return currentChance;

	const levelDifference = controller.level - pet.level;
	const rangerLevelBonus = controller.level * 3;
	const levelDifferenceBonus = Math.max( -200, Math.min( 100, levelDifference * 10 ));
	return Math.max( 0, Math.min( 1000, currentChance + rangerLevelBonus + levelDifferenceBonus ));
}

/**
 * Rangers lose less loyalty on failed commands as they gain levels.
 * @param {Character} controller
 * @param {Character} pet
 * @param {PetCommandType} commandType
 * @param {boolean} succeeded
 * @param {number} currentLoyaltyChange
 * @returns {number | null}
 */
function onPetCommandResult( controller, pet, commandType, succeeded, currentLoyaltyChange )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( controller ) ||
		!ValidateObject( pet ) || controller.npc || controller.levelClass != rangerClassId )
		return null;
	if( succeeded || currentLoyaltyChange >= 0 )
		return currentLoyaltyChange;

	const loyaltyProtection = Math.floor( controller.level / 20 );
	return Math.min( -1, currentLoyaltyChange + loyaltyProtection );
}

/**
 * In level mode every class may receive a rideable mount. Other pets require
 * a Ranger whose level meets or exceeds the pet's level.
 * @param {Character} oldOwner
 * @param {Character} newOwner
 * @param {Character} pet
 * @param {boolean} isMount
 * @returns {boolean | null}
 */
function onPetTransferAttempt( oldOwner, newOwner, pet, isMount )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( oldOwner ) ||
		!ValidateObject( newOwner ) || !ValidateObject( pet ))
		return null;
	if( isMount )
		return true;
	return !newOwner.npc && newOwner.levelClass == rangerClassId && newOwner.level >= pet.level;
}
