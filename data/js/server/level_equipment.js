/// <reference path="../definitions.d.ts" />
// @ts-check

// Class equipment awarded from NPC kills while the optional level system is
// active. The global onCorpseCreated lifecycle hook invokes this script so
// special NPCs that consume their own onDeath event still receive one roll.
const levelEquipmentRequirements = [5, 10, 20, 30, 40, 50];
const levelEquipmentDropChance = [2, 3, 4, 6, 10, 18];
const levelEquipmentTierNames = ["Recruit", "Adventurer", "Dungeon", "Veteran", "Heroic", "Mythic"];
const levelEquipmentClassNames = ["", "Warrior", "Mage", "Rogue", "Ranger", "Druid", "Cleric", "Bard"];
const levelEquipmentClassKeys = ["warrior", "mage", "rogue", "ranger", "druid", "cleric", "bard"];
const levelEquipmentSlotKeys = ["weapon", "chest", "head"];

/** @type { ( npcLevel: number ) => number } */
function GetLevelEquipmentTier( npcLevel )
{
	var tier = -1;
	for( var i = 0; i < levelEquipmentRequirements.length; ++i )
	{
		if( npcLevel >= levelEquipmentRequirements[i] )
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

	var maxTier = GetLevelEquipmentTier( Math.max( 0, parseInt( cNpc.level, 10 ) || 0 ));
	if( maxTier < 0 || RandomNumber( 1, 100 ) > levelEquipmentDropChance[maxTier] )
		return false;

	// Most drops use the defeated NPC's current tier, with occasional lower-tier
	// rewards so earlier equipment remains available for alts and trading.
	var dropTier = maxTier;
	var tierRoll = RandomNumber( 1, 100 );
	if( maxTier >= 2 && tierRoll <= 10 )
		dropTier = maxTier - 2;
	else if( maxTier >= 1 && tierRoll <= 35 )
		dropTier = maxTier - 1;

	var classKey = levelEquipmentClassKeys[RandomNumber( 0, levelEquipmentClassKeys.length - 1 )];
	var slotKey = levelEquipmentSlotKeys[RandomNumber( 0, levelEquipmentSlotKeys.length - 1 )];
	var sectionID = "levelgear_" + classKey + "_" + slotKey + "_" + levelEquipmentRequirements[dropTier];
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

	var requiredLevel = parseInt( levelItem.GetTag( "levelRequired" ), 10 ) || 0;
	var requiredClass = parseInt( levelItem.GetTag( "classRequired" ), 10 ) || 0;
	var tier = parseInt( levelItem.GetTag( "levelGearTier" ), 10 ) || 0;
	var tooltipLines = [];
	if( tier > 0 && tier <= levelEquipmentTierNames.length )
		tooltipLines.push( levelEquipmentTierNames[tier - 1] + " level gear" );
	if( requiredLevel > 0 )
		tooltipLines.push( "Requires level " + requiredLevel );
	if( requiredClass > 0 && requiredClass < levelEquipmentClassNames.length )
		tooltipLines.push( "Class: " + levelEquipmentClassNames[requiredClass] );
	return tooltipLines.join( "\n" );
}

