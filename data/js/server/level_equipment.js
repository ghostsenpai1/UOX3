/// <reference path="../definitions.d.ts" />
// @ts-check

// Class equipment awarded from NPC kills while the optional level system is
// active. The global onCorpseCreated lifecycle hook invokes this script so
// special NPCs that consume their own onDeath event still receive one roll.

function GetLevelEquipmentTierDefinitions()
{
	var definitions = [];
	var tierCount = Math.max( 0, parseInt( String( GetLevelSystemProperty( "GEARTIERCOUNT" ) || "0" ), 10 ) || 0 );
	for( var tierId = 1; tierId <= tierCount; ++tierId )
	{
		var values = String( GetLevelSystemProperty( "GEARTIER" + tierId ) || "" ).split( "," );
		var requiredLevel = parseInt( values[0], 10 );
		var dropChance = parseInt( values[1], 10 );
		if( values.length < 3 || isNaN( requiredLevel ) || requiredLevel < 1 || isNaN( dropChance ) || dropChance < 0 )
			continue;
		definitions.push({ level: requiredLevel, chance: Math.min( 100, dropChance ), name: values.slice( 2 ).join( "," ).trim() });
	}
	return definitions;
}

function GetLevelEquipmentClassKeys()
{
	var classKeys = [];
	for( var classId = 1; classId <= GetLevelClassCount(); ++classId )
	{
		var classKey = String( GetLevelClassProperty( classId, "KEY" ) || "" ).toLowerCase();
		if( classKey.length > 0 )
			classKeys.push( classKey );
	}
	return classKeys;
}

function GetLevelEquipmentSlotKeys()
{
	return String( GetLevelSystemProperty( "GEARSLOTS" ) || "" ).split( "," ).map( function( slotName )
	{
		return slotName.trim().toLowerCase();
	}).filter( function( slotName ) { return slotName.length > 0; });
}

/** @type { ( npcLevel: number ) => number } */
function GetLevelEquipmentTier( npcLevel, tierDefinitions )
{
	var tier = -1;
	for( var i = 0; i < tierDefinitions.length; ++i )
	{
		if( npcLevel >= tierDefinitions[i].level )
			tier = i;
	}
	return tier;
}

/** @type { ( cNpc: Character, iCorpse: Item ) => boolean } */
function RollLevelEquipment( cNpc, iCorpse )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( cNpc ) || !cNpc.npc ||
		!ValidateObject( iCorpse ) || cNpc.tamed || ValidateObject( cNpc.owner ))
	{
		return false;
	}

	// The native hook and any future scripted callers can safely coexist.
	if( cNpc.GetTempTag( "levelEquipmentRolled" ))
		return false;
	cNpc.SetTempTag( "levelEquipmentRolled", 1 );

	var tierDefinitions = GetLevelEquipmentTierDefinitions();
	var maxTier = GetLevelEquipmentTier( Math.max( 0, parseInt( cNpc.level, 10 ) || 0 ), tierDefinitions );
	if( maxTier < 0 || RandomNumber( 1, 100 ) > tierDefinitions[maxTier].chance )
		return false;

	// Most drops use the defeated NPC's current tier, with occasional lower-tier
	// rewards so earlier equipment remains available for alts and trading.
	var dropTier = maxTier;
	var tierRoll = RandomNumber( 1, 100 );
	if( maxTier >= 2 && tierRoll <= 10 )
		dropTier = maxTier - 2;
	else if( maxTier >= 1 && tierRoll <= 35 )
		dropTier = maxTier - 1;

	var classKeys = GetLevelEquipmentClassKeys();
	var slotKeys = GetLevelEquipmentSlotKeys();
	if( classKeys.length == 0 || slotKeys.length == 0 )
		return false;
	var classKey = classKeys[RandomNumber( 0, classKeys.length - 1 )];
	var slotKey = slotKeys[RandomNumber( 0, slotKeys.length - 1 )];
	var sectionID = "levelgear_" + classKey + "_" + slotKey + "_" + tierDefinitions[dropTier].level;
	var levelItem = CreateDFNItem( null, null, sectionID, 1, "ITEM", false );
	if( ValidateObject( levelItem ))
		levelItem.container = iCorpse;

	return false;
}

/** @type { ( levelItem: BaseObject, pSocket: Socket ) => string } */
function onTooltip( levelItem, pSocket )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( levelItem ))
		return "";

	var requiredLevel = Number( levelItem.requiredLevel || 0 );
	var classMask = Number( levelItem.levelClassMask || 0 ) >>> 0;
	var tier = Number( levelItem.gearTier || 0 );
	var tooltipLines = [];
	var tierDefinitions = GetLevelEquipmentTierDefinitions();
	if( tier > 0 && tier <= tierDefinitions.length )
		tooltipLines.push( tierDefinitions[tier - 1].name + " level gear" );
	if( requiredLevel > 0 )
		tooltipLines.push( "Requires level " + requiredLevel );
	if( classMask == 0x80000000 )
	{
		tooltipLines.push( "Class: None" );
	}
	else if( classMask > 0 )
	{
		var classNames = [];
		var classCount = Math.min( 31, GetLevelClassCount() );
		for( var classId = 1; classId <= classCount; ++classId )
		{
			if(( classMask & ( 1 << ( classId - 1 ))) != 0 )
				classNames.push( String( GetLevelClassProperty( classId, "NAME" ) || ( "Class " + classId )));
		}
		if( classNames.length > 0 )
			tooltipLines.push( "Class: " + classNames.join( ", " ));
	}
	return tooltipLines.join( "\n" );
}

