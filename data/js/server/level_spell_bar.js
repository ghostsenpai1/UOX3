/// <reference path="../definitions.d.ts" />
// @ts-check

const spellBarGumpId = 0xffff + 2518;
const levelSystemScriptId = 2509;
const spellButtonBase = 31000;
const spellBarEnabledTag = "levelSpellBarEnabled";
const spellBarLayoutTagPrefix = "levelSpellBarLayout_";
const customTooltipCliloc = 1042971;

function ParseSpellBarIds( rawValue )
{
	const spellIds = [];
	const fields = String( rawValue || "" ).split( "," );
	for( let fieldIndex = 0; fieldIndex < fields.length; ++fieldIndex )
	{
		const spellId = Number( fields[fieldIndex] );
		if( spellId > 0 && spellId <= GetSpellCount() && spellIds.indexOf( spellId ) < 0 )
			spellIds.push( spellId );
	}
	return spellIds;
}

function GetSpellBarIds( pUser )
{
	if( !ValidateObject( pUser ) || pUser.levelClass <= 0 )
		return [];
	return ParseSpellBarIds( pUser.GetTag( spellBarLayoutTagPrefix + pUser.levelClass ));
}

function SaveSpellBarIds( pUser, spellIds )
{
	pUser.SetTag( spellBarLayoutTagPrefix + pUser.levelClass, spellIds.length > 0 ? spellIds.join( "," ) : null );
}

function IsSpellOnBar( pUser, spellId )
{
	return GetSpellBarIds( pUser ).indexOf( Number( spellId )) >= 0;
}

/** Add or remove one known spell from the character's per-class bar layout. */
function ToggleSpellOnBar( pUser, spellId )
{
	spellId = Number( spellId );
	if( !ValidateObject( pUser ) || !TriggerEvent( levelSystemScriptId, "IsSpellBarFeatureEnabled" ) ||
		!TriggerEvent( levelSystemScriptId, "IsLevelSpellKnown", pUser, spellId ))
		return false;

	const spellIds = GetSpellBarIds( pUser );
	const selectedIndex = spellIds.indexOf( spellId );
	if( selectedIndex >= 0 )
		spellIds.splice( selectedIndex, 1 );
	else
	{
		const maxSpells = Number( TriggerEvent( levelSystemScriptId, "GetSpellBarSlotLimit" ) || 16 );
		if( spellIds.length >= maxSpells )
		{
			if( pUser.socket != null )
				pUser.socket.SysMessage( "Your spell bar can hold up to " + maxSpells + " spells." );
			return false;
		}
		spellIds.push( spellId );
	}
	SaveSpellBarIds( pUser, spellIds );
	RestoreSpellBar( pUser );
	return true;
}

function GetSpellBarTooltip( spellId )
{
	const spell = Spells[spellId];
	let tooltip = spell.name + "<br>Level " + Math.max( 1, spell.requiredLevel ) + " - " + spell.mana + " mana";
	if( spell.mantra.length > 0 )
		tooltip += "<br>Mantra: " + spell.mantra;
	return tooltip;
}

/** Draw the selected known Magery spells in a compact movable toolbar. */
function DisplaySpellBar( pUser )
{
	if( !ValidateObject( pUser ) || pUser.socket == null || pUser.levelClass <= 0 ||
		!TriggerEvent( levelSystemScriptId, "IsSpellBarFeatureEnabled" ))
	{
		SuspendSpellBar( pUser );
		return false;
	}

	const selectedIds = GetSpellBarIds( pUser );
	const spellIds = [];
	for( let spellIndex = 0; spellIndex < selectedIds.length; ++spellIndex )
	{
		const spellId = selectedIds[spellIndex];
		if( TriggerEvent( levelSystemScriptId, "IsLevelSpellKnown", pUser, spellId ))
			spellIds.push( spellId );
	}

	const pSocket = pUser.socket;
	pSocket.CloseGump( spellBarGumpId, 0 );
	if( spellIds.length == 0 )
		return false;

	const iconSpacing = 54;
	const rowSpacing = 58;
	const maxIconsPerRow = 8;
	const iconStart = 28;
	const iconsPerRow = Math.min( maxIconsPerRow, spellIds.length );
	const rowCount = Math.ceil( spellIds.length / maxIconsPerRow );
	const barWidth = iconStart + iconsPerRow * iconSpacing + 8;
	const barHeight = 12 + rowCount * rowSpacing;
	const spellBar = new Gump();
	spellBar.AddPage( 0 );
	spellBar.NoClose();
	spellBar.NoDispose();
	spellBar.NoResize();
	spellBar.AddBackground( 0, 0, barWidth, barHeight, 5054 );
	spellBar.AddCheckerTrans( 5, 5, barWidth - 10, barHeight - 10 );
	spellBar.AddText( 8, 25, 68, "S" );

	for( let spellIndex = 0; spellIndex < spellIds.length; ++spellIndex )
	{
		const spellId = spellIds[spellIndex];
		const x = iconStart + ( spellIndex % maxIconsPerRow ) * iconSpacing;
		const y = 8 + Math.floor( spellIndex / maxIconsPerRow ) * rowSpacing;
		const icon = spellId >= 1 && spellId <= 64 ? 2239 + spellId : 4005;
		spellBar.AddButton( x, y, icon, icon, 1, 0, spellButtonBase + spellId );
		spellBar.AddToolTip( customTooltipCliloc, pSocket, GetSpellBarTooltip( spellId ));
	}

	spellBar.Send( pSocket );
	spellBar.Free();
	return true;
}

function SetSpellBarEnabled( pUser, enabled )
{
	if( !ValidateObject( pUser ))
		return false;
	if( enabled )
	{
		pUser.SetTag( spellBarEnabledTag, 1 );
		if( GetSpellBarIds( pUser ).length == 0 && pUser.socket != null )
			pUser.socket.SysMessage( "Select learned spells on the Spell Progression page to fill the spell bar." );
		return DisplaySpellBar( pUser );
	}
	pUser.SetTag( spellBarEnabledTag, null );
	SuspendSpellBar( pUser );
	return true;
}

function ToggleSpellBar( pUser )
{
	if( !ValidateObject( pUser ))
		return false;
	return SetSpellBarEnabled( pUser, !pUser.GetTag( spellBarEnabledTag ));
}

function RestoreSpellBar( pUser )
{
	if( ValidateObject( pUser ) && pUser.GetTag( spellBarEnabledTag ))
		return DisplaySpellBar( pUser );
	return false;
}

function SuspendSpellBar( pUser )
{
	if( ValidateObject( pUser ) && pUser.socket != null )
		pUser.socket.CloseGump( spellBarGumpId, 0 );
}

function onGumpPress( pSocket, buttonId, gumpData )
{
	if( pSocket == null )
		return;
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser ) || !pUser.GetTag( spellBarEnabledTag ))
		return;
	if( buttonId > spellButtonBase && buttonId <= spellButtonBase + GetSpellCount() )
	{
		TriggerEvent( levelSystemScriptId, "CastLearnedSpell", pUser, buttonId - spellButtonBase );
		DisplaySpellBar( pUser );
	}
}
