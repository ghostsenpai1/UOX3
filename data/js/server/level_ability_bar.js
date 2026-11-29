/// <reference path="../definitions.d.ts" />
// @ts-check

const abilityBarGumpId = 0xffff + 2510;
const levelSystemScriptId = 2509;
const abilityButtonBase = 10000;
const abilityBarEnabledTag = "levelAbilityBarEnabled";
const abilityBarLayoutTagPrefix = "levelAbilityBarLayout_";
const abilityBarCustomizedTagPrefix = "levelAbilityBarCustomized_";
const customTooltipCliloc = 1042971;

/** Return the toolbar-facing data for one class ability. */
function GetAbilityBarEntry( classId, abilityIndex )
{
	return {
		id: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ID" ) || 0 ),
		name: String( GetLevelClassAbilityProperty( classId, abilityIndex, "NAME" ) || ( "Ability " + abilityIndex )),
		description: String( GetLevelClassAbilityProperty( classId, abilityIndex, "DESCRIPTION" ) || "" ),
		action: String( GetLevelClassAbilityProperty( classId, abilityIndex, "ACTION" ) || "PASSIVE" ).toUpperCase(),
		icon: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "ICON" ) || 0 ),
		level: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "LEVEL" ) || 1 ),
		manaCost: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "MANACOST" ) || 0 ),
		staminaCost: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "STAMINACOST" ) || 0 ),
		cooldown: Number( GetLevelClassAbilityProperty( classId, abilityIndex, "COOLDOWN" ) || 0 )
	};
}

function GetAbilityBarCooldown( pUser, abilityId )
{
	const expiresAt = Number( pUser.GetTag( "levelAbilityCooldown_" + abilityId ) || 0 );
	return Math.max( 0, Math.ceil(( expiresAt - GetCurrentClock() ) / 1000 ));
}

function GetAbilityBarTooltip( ability, cooldownRemaining )
{
	const costs = [];
	if( ability.manaCost > 0 ) costs.push( ability.manaCost + " mana" );
	if( ability.staminaCost > 0 ) costs.push( ability.staminaCost + " stamina" );
	if( ability.cooldown > 0 ) costs.push( ability.cooldown + "s cooldown" );
	let tooltip = ability.name + "<br>" + ability.description;
	if( costs.length > 0 ) tooltip += "<br>" + costs.join( " - " );
	if( cooldownRemaining > 0 ) tooltip += "<br>Ready in " + cooldownRemaining + "s";
	return tooltip;
}

/** Apply the character's saved per-class selection and ordering to the available entries. */
function GetOrderedAbilityBarEntries( pUser, entries )
{
	const classId = pUser.levelClass;
	if( !pUser.GetTag( abilityBarCustomizedTagPrefix + classId ))
		return entries;

	const rawLayout = String( pUser.GetTag( abilityBarLayoutTagPrefix + classId ) || "" );
	const savedIds = rawLayout.split( "," );
	const entriesById = {};
	for( let entryIndex = 0; entryIndex < entries.length; ++entryIndex )
		entriesById[String( entries[entryIndex].ability.id )] = entries[entryIndex];

	const orderedEntries = [];
	for( let savedIndex = 0; savedIndex < savedIds.length; ++savedIndex )
	{
		const savedId = savedIds[savedIndex];
		if( entriesById[savedId] != null )
		{
			orderedEntries.push( entriesById[savedId] );
			delete entriesById[savedId];
		}
	}
	return orderedEntries;
}

/** Draw the selected unlocked active abilities in one compact, movable toolbar. */
function DisplayAbilityBar( pUser )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass == 0 )
	{
		SuspendAbilityBar( pUser );
		return false;
	}

	let entries = [];
	const abilityCount = GetLevelClassAbilityCount( pUser.levelClass );
	for( let abilityIndex = 0; abilityIndex < abilityCount; ++abilityIndex )
	{
		const ability = GetAbilityBarEntry( pUser.levelClass, abilityIndex );
		if( pUser.level >= ability.level && ability.action != "PASSIVE" )
			entries.push({ index: abilityIndex, ability: ability });
	}
	entries = GetOrderedAbilityBarEntries( pUser, entries );

	const pSocket = pUser.socket;
	pSocket.CloseGump( abilityBarGumpId, 0 );
	if( entries.length == 0 )
		return false;

	const iconSpacing = 54;
	const rowSpacing = 58;
	const maxIconsPerRow = 8;
	const iconStart = 28;
	const iconsPerRow = Math.min( maxIconsPerRow, entries.length );
	const rowCount = Math.ceil( entries.length / maxIconsPerRow );
	const barWidth = iconStart + iconsPerRow * iconSpacing + 8;
	const barHeight = 12 + rowCount * rowSpacing;
	const abilityBar = new Gump();
	abilityBar.AddPage( 0 );
	abilityBar.NoClose();
	abilityBar.NoDispose();
	abilityBar.NoResize();
	abilityBar.AddBackground( 0, 0, barWidth, barHeight, 5054 );
	abilityBar.AddCheckerTrans( 5, 5, barWidth - 10, barHeight - 10 );
	abilityBar.AddText( 8, 25, 68, "A" );

	for( let entryIndex = 0; entryIndex < entries.length; ++entryIndex )
	{
		const entry = entries[entryIndex];
		const ability = entry.ability;
		const x = iconStart + ( entryIndex % maxIconsPerRow ) * iconSpacing;
		const y = 8 + Math.floor( entryIndex / maxIconsPerRow ) * rowSpacing;
		const icon = ability.icon > 0 ? ability.icon : 4005;
		const cooldownRemaining = GetAbilityBarCooldown( pUser, ability.id );
		abilityBar.AddButton( x, y, icon, icon, 1, 0, abilityButtonBase + entry.index );
		// UOX3's custom tooltip helper takes the socket before replacement text.
		abilityBar.AddToolTip( customTooltipCliloc, pSocket, GetAbilityBarTooltip( ability, cooldownRemaining ));
		if( cooldownRemaining > 0 )
			abilityBar.AddText( x + 8, y + 42, 33, cooldownRemaining + "s" );
	}

	abilityBar.Send( pSocket );
	abilityBar.Free();
	return true;
}

function SetAbilityBarEnabled( pUser, enabled )
{
	if( !ValidateObject( pUser ))
		return false;
	if( enabled )
	{
		pUser.SetTag( abilityBarEnabledTag, 1 );
		return DisplayAbilityBar( pUser );
	}
	pUser.SetTag( abilityBarEnabledTag, null );
	SuspendAbilityBar( pUser );
	return true;
}

function ToggleAbilityBar( pUser )
{
	if( !ValidateObject( pUser ))
		return false;
	return SetAbilityBarEnabled( pUser, !pUser.GetTag( abilityBarEnabledTag ));
}

function RestoreAbilityBar( pUser )
{
	if( ValidateObject( pUser ) && pUser.GetTag( abilityBarEnabledTag ))
		return DisplayAbilityBar( pUser );
	return false;
}

/** Close the client gump without changing the player's saved preference. */
function SuspendAbilityBar( pUser )
{
	if( ValidateObject( pUser ) && pUser.socket != null )
		pUser.socket.CloseGump( abilityBarGumpId, 0 );
}

/** Ability-bar buttons reuse the central class ability validator and dispatcher. */
function onGumpPress( pSocket, buttonId, gumpData )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || pSocket == null )
		return;
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser ) || !pUser.GetTag( abilityBarEnabledTag ))
		return;

	const abilityCount = GetLevelClassAbilityCount( pUser.levelClass );
	if( buttonId >= abilityButtonBase && buttonId < abilityButtonBase + abilityCount )
	{
		TriggerEvent( levelSystemScriptId, "ActivateClassAbility", pUser, buttonId - abilityButtonBase );
		DisplayAbilityBar( pUser );
	}
}
