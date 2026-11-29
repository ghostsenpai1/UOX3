/// <reference path="../definitions.d.ts" />
// @ts-check

const abilityBarScriptId = 2510;
const configGumpId = 0xffff + 2511;
const abilitiesPerConfigPage = 5;
const abilityBarEnabledTag = "levelAbilityBarEnabled";
const abilityBarLayoutTagPrefix = "levelAbilityBarLayout_";
const abilityBarCustomizedTagPrefix = "levelAbilityBarCustomized_";
const toggleButtonBase = 1000;
const moveLeftButtonBase = 2000;
const moveRightButtonBase = 3000;

function GetConfigAbility( classId, abilityIndex )
{
	return {
		id: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ID" ) || 0 ),
		name: String( GetLevelClassAbilityProperty( classId, abilityIndex, "NAME" ) || ( "Ability " + abilityIndex )),
		description: String( GetLevelClassAbilityProperty( classId, abilityIndex, "DESCRIPTION" ) || "" ),
		action: String( GetLevelClassAbilityProperty( classId, abilityIndex, "ACTION" ) || "PASSIVE" ).toUpperCase(),
		icon: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ICON" ) || 0 ),
		level: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "LEVEL" ) || 1 )
	};
}

/** Return every unlocked active ability that can be placed on the bar. */
function GetConfigAbilities( pUser )
{
	const abilities = [];
	const abilityCount = GetLevelClassAbilityCount( pUser.levelClass );
	for( let abilityIndex = 0; abilityIndex < abilityCount; ++abilityIndex )
	{
		const ability = GetConfigAbility( pUser.levelClass, abilityIndex );
		if( pUser.level >= ability.level && ability.action != "PASSIVE" )
			abilities.push({ index: abilityIndex, ability: ability });
	}
	return abilities;
}

/** Read the selected IDs in their saved display order. Uncustomized bars default to all abilities. */
function GetSelectedAbilityIds( pUser, abilities )
{
	const classId = pUser.levelClass;
	if( !pUser.GetTag( abilityBarCustomizedTagPrefix + classId ))
	{
		const defaultIds = [];
		for( let abilityIndex = 0; abilityIndex < abilities.length; ++abilityIndex )
			defaultIds.push( abilities[abilityIndex].ability.id );
		return defaultIds;
	}

	const availableIds = {};
	for( let abilityIndex = 0; abilityIndex < abilities.length; ++abilityIndex )
		availableIds[String( abilities[abilityIndex].ability.id )] = true;

	const rawLayout = String( pUser.GetTag( abilityBarLayoutTagPrefix + classId ) || "" );
	const savedIds = rawLayout.split( "," );
	const selectedIds = [];
	for( let savedIndex = 0; savedIndex < savedIds.length; ++savedIndex )
	{
		const abilityId = Number( savedIds[savedIndex] );
		if( availableIds[String( abilityId )] && selectedIds.indexOf( abilityId ) == -1 )
			selectedIds.push( abilityId );
	}
	return selectedIds;
}

function SaveSelectedAbilityIds( pUser, selectedIds )
{
	const classId = pUser.levelClass;
	pUser.SetTag( abilityBarCustomizedTagPrefix + classId, 1 );
	pUser.SetTag( abilityBarLayoutTagPrefix + classId, selectedIds.length > 0 ? selectedIds.join( "," ) : "none" );
	TriggerEvent( abilityBarScriptId, "RestoreAbilityBar", pUser );
}

function ResetAbilityBarLayout( pUser )
{
	const classId = pUser.levelClass;
	pUser.SetTag( abilityBarCustomizedTagPrefix + classId, null );
	pUser.SetTag( abilityBarLayoutTagPrefix + classId, null );
	TriggerEvent( abilityBarScriptId, "RestoreAbilityBar", pUser );
}

function FindConfigAbilityByIndex( abilities, abilityIndex )
{
	for( let entryIndex = 0; entryIndex < abilities.length; ++entryIndex )
	{
		if( abilities[entryIndex].index == abilityIndex )
			return abilities[entryIndex];
	}
	return null;
}

function DisplayAbilityBarConfig( pUser, page )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 )
		return false;

	const abilities = GetConfigAbilities( pUser );
	const selectedIds = GetSelectedAbilityIds( pUser, abilities );
	const pageCount = Math.max( 1, Math.ceil( abilities.length / abilitiesPerConfigPage ));
	page = Math.max( 0, Math.min( Number( page ) || 0, pageCount - 1 ));
	pUser.SetTempTag( "levelAbilityBarConfigPage", page );
	const pSocket = pUser.socket;
	pSocket.CloseGump( configGumpId, 0 );

	const configGump = new Gump();
	configGump.AddPage( 0 );
	configGump.NoResize();
	configGump.AddBackground( 0, 0, 610, 505, 5054 );
	configGump.AddCheckerTrans( 12, 12, 586, 481 );
	configGump.AddButton( 572, 12, 4017, 4018, 1, 0, 0 );
	configGump.AddHTMLGump( 20, 16, 550, 28, false, false, "<CENTER><BASEFONT COLOR=#E8C96B>Ability Bar Setup</BASEFONT></CENTER>" );
	configGump.AddHTMLGump( 28, 44, 554, 34, false, false,
		"<CENTER><BASEFONT COLOR=#C0C0C0>Choose visible abilities and arrange their left-to-right order.</BASEFONT></CENTER>" );

	if( abilities.length == 0 )
	{
		configGump.AddHTMLGump( 40, 110, 530, 50, false, false,
			"<CENTER><BASEFONT COLOR=#C0C0C0>No active class abilities are unlocked yet.</BASEFONT></CENTER>" );
	}
	else
	{
		const firstEntry = page * abilitiesPerConfigPage;
		const lastEntry = Math.min( abilities.length, firstEntry + abilitiesPerConfigPage );
		let y = 80;
		for( let entryIndex = firstEntry; entryIndex < lastEntry; ++entryIndex )
		{
			const entry = abilities[entryIndex];
			const ability = entry.ability;
			const selectedIndex = selectedIds.indexOf( ability.id );
			const selected = selectedIndex >= 0;
			configGump.AddBackground( 25, y, 560, 68, 3000 );
			configGump.AddGump( 38, y + 11, ability.icon > 0 ? ability.icon : 4005 );
			configGump.AddText( 92, y + 8, selected ? 68 : 33, ability.name );
			configGump.AddHTMLGump( 92, y + 31, 275, 28, false, false,
				"<BASEFONT COLOR=#202020>" + ability.description + "</BASEFONT>" );

			configGump.AddButton( 382, y + 21, selected ? 4014 : 4005, selected ? 4016 : 4007, 1, 0, toggleButtonBase + entry.index );
			configGump.AddText( 410, y + 22, selected ? 68 : 33, selected ? "Slot " + ( selectedIndex + 1 ) : "Hidden" );
			if( selected && selectedIndex > 0 )
				configGump.AddButton( 495, y + 20, 4014, 4016, 1, 0, moveLeftButtonBase + entry.index );
			if( selected && selectedIndex + 1 < selectedIds.length )
				configGump.AddButton( 542, y + 20, 4005, 4007, 1, 0, moveRightButtonBase + entry.index );
			y += 73;
		}
	}

	configGump.AddButton( 28, 461, 4014, 4016, 1, 0, 4001 );
	configGump.AddText( 60, 462, 1152, "Reset Defaults" );
	configGump.AddButton( 190, 461, 4005, 4007, 1, 0, 4002 );
	configGump.AddText( 222, 462, 1152, pUser.GetTag( abilityBarEnabledTag ) ? "Hide Bar" : "Show Bar" );
	configGump.AddButton( 322, 461, 4017, 4018, 1, 0, 0 );
	configGump.AddText( 354, 462, 1152, "Done" );
	if( page > 0 )
		configGump.AddButton( 440, 461, 4014, 4016, 1, 0, 4101 );
	if( page + 1 < pageCount )
		configGump.AddButton( 542, 461, 4005, 4007, 1, 0, 4102 );
	configGump.AddText( 480, 462, 1152, ( page + 1 ) + " / " + pageCount );

	configGump.Send( pSocket );
	configGump.Free();
	return true;
}

function onGumpPress( pSocket, buttonId, gumpData )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || pSocket == null )
		return;
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser ) || pUser.levelClass == 0 )
		return;

	const page = Number( pUser.GetTempTag( "levelAbilityBarConfigPage" ) || 0 );
	const abilities = GetConfigAbilities( pUser );
	let selectedIds = GetSelectedAbilityIds( pUser, abilities );
	let abilityIndex = -1;
	if( buttonId >= toggleButtonBase && buttonId < moveLeftButtonBase )
		abilityIndex = buttonId - toggleButtonBase;
	else if( buttonId >= moveLeftButtonBase && buttonId < moveRightButtonBase )
		abilityIndex = buttonId - moveLeftButtonBase;
	else if( buttonId >= moveRightButtonBase && buttonId < 4000 )
		abilityIndex = buttonId - moveRightButtonBase;

	if( abilityIndex >= 0 )
	{
		const entry = FindConfigAbilityByIndex( abilities, abilityIndex );
		if( entry == null )
		{
			DisplayAbilityBarConfig( pUser, page );
			return;
		}
		const selectedIndex = selectedIds.indexOf( entry.ability.id );
		if( buttonId >= toggleButtonBase && buttonId < moveLeftButtonBase )
		{
			if( selectedIndex >= 0 )
				selectedIds.splice( selectedIndex, 1 );
			else
				selectedIds.push( entry.ability.id );
		}
		else if( buttonId >= moveLeftButtonBase && buttonId < moveRightButtonBase && selectedIndex > 0 )
		{
			const previousId = selectedIds[selectedIndex - 1];
			selectedIds[selectedIndex - 1] = selectedIds[selectedIndex];
			selectedIds[selectedIndex] = previousId;
		}
		else if( buttonId >= moveRightButtonBase && buttonId < 4000 && selectedIndex >= 0 && selectedIndex + 1 < selectedIds.length )
		{
			const nextId = selectedIds[selectedIndex + 1];
			selectedIds[selectedIndex + 1] = selectedIds[selectedIndex];
			selectedIds[selectedIndex] = nextId;
		}
		SaveSelectedAbilityIds( pUser, selectedIds );
		DisplayAbilityBarConfig( pUser, page );
		return;
	}

	if( buttonId == 4001 )
		ResetAbilityBarLayout( pUser );
	else if( buttonId == 4002 )
		TriggerEvent( abilityBarScriptId, "ToggleAbilityBar", pUser );
	else if( buttonId == 4101 || buttonId == 4102 )
	{
		DisplayAbilityBarConfig( pUser, page + ( buttonId == 4101 ? -1 : 1 ));
		return;
	}
	else
		return;
	DisplayAbilityBarConfig( pUser, page );
}
