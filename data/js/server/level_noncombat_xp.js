/// <reference path="../definitions.d.ts" />
// @ts-check

// Level-system character experience awarded outside combat. This script is
// attached to players only while LEVELSYSTEMENABLED is active, but every public
// entry point also checks the setting so TriggerEvent callers remain safe.
function GetLevelXPSetting( propertyName, defaultValue )
{
	var rawValue = GetLevelSystemProperty( propertyName );
	if( rawValue == null )
		return defaultValue;
	var configuredValue = Number( rawValue );
	return isFinite( configuredValue ) && configuredValue >= 0 ? configuredValue : defaultValue;
}

/** @type { ( pUser: Character ) => boolean } */
function CanReceiveNonCombatExperience( pUser )
{
	return GetServerSetting( "LevelSystemEnabled" ) && ValidateObject( pUser ) && pUser.isChar &&
		!pUser.npc && pUser.levelClass > 0 && pUser.level < GetServerSetting( "LevelCap" );
}

/** @type { ( pUser: Character ) => number } */
function GetNextLevelExperienceStep( pUser )
{
	var baseExperience = parseInt( GetServerSetting( "LevelBaseExperience" ), 10 );
	if( isNaN( baseExperience ) || baseExperience <= 0 )
	{
		baseExperience = 1000;
	}

	return baseExperience * Math.max( 1, parseInt( pUser.level, 10 ) || 1 );
}

/** @type { ( pUser: Character, fixedAmount: number|undefined|null, percentAmount: number|undefined|null, defaultPercent: number ) => number } */
function ResolveNonCombatExperience( pUser, fixedAmount, percentAmount, defaultPercent )
{
	if( fixedAmount != null && typeof fixedAmount != "undefined" )
	{
		var fixedXP = parseInt( fixedAmount, 10 );
		if( !isNaN( fixedXP ) && fixedXP >= 0 )
		{
			return fixedXP;
		}
	}

	var percentXP = defaultPercent;
	if( percentAmount != null && typeof percentAmount != "undefined" )
	{
		var configuredPercent = parseFloat( percentAmount );
		if( !isNaN( configuredPercent ) && configuredPercent >= 0 )
		{
			percentXP = configuredPercent;
		}
	}

	if( percentXP <= 0 )
	{
		return 0;
	}

	return Math.max( 1, Math.round( GetNextLevelExperienceStep( pUser ) * percentXP / 100 ));
}

/** @type { ( pUser: Character, amount: number, sourceType?: ExperienceSourceType, source?: Character|null ) => number } */
function AwardNonCombatExperience( pUser, amount, sourceType, source )
{
	if( !CanReceiveNonCombatExperience( pUser ))
	{
		return 0;
	}

	amount = Math.floor( Number( amount ));
	if( !isFinite( amount ) || amount <= 0 )
	{
		return 0;
	}

	pUser.AddExperience( amount, sourceType == null ? EXPERIENCESOURCE_GENERIC : sourceType,
		ValidateObject( source ) ? source : null );
	return amount;
}

/** @type { ( questType: string ) => number } */
function GetDefaultQuestExperiencePercent( questType )
{
	switch( String( questType || "" ).toLowerCase() )
	{
		case "collect":
		case "delivery":
			return GetLevelXPSetting( "QUESTXPCOLLECT", 15 );
		case "timecollect":
		case "kill":
		case "skillgain":
		case "tame":
			return GetLevelXPSetting( "QUESTXPSTANDARD", 20 );
		case "timekills":
		case "escort":
			return GetLevelXPSetting( "QUESTXPESCORT", 25 );
		case "multi":
			return GetLevelXPSetting( "QUESTXPMULTI", 30 );
		default:
			return GetLevelXPSetting( "QUESTXPSTANDARD", 20 );
	}
}

/** @type { ( pUser: Character, questType: string, fixedAmount?: number|null, percentAmount?: number|null ) => number } */
function AwardQuestCompletionExperience( pUser, questType, fixedAmount, percentAmount )
{
	if( !CanReceiveNonCombatExperience( pUser ))
	{
		return 0;
	}

	return AwardNonCombatExperience( pUser, ResolveNonCombatExperience(
		pUser, fixedAmount, percentAmount, GetDefaultQuestExperiencePercent( questType )), EXPERIENCESOURCE_QUEST );
}

/** @type { ( pUser: Character, fixedAmount?: number|null, percentAmount?: number|null ) => number } */
function AwardQuestObjectiveExperience( pUser, fixedAmount, percentAmount )
{
	if( !CanReceiveNonCombatExperience( pUser ))
	{
		return 0;
	}

	return AwardNonCombatExperience( pUser, ResolveNonCombatExperience(
		pUser, fixedAmount, percentAmount, GetLevelXPSetting( "OBJECTIVEXPPERCENT", 5 )), EXPERIENCESOURCE_OBJECTIVE );
}

/** @type { ( pUser: Character, fixedAmount?: number|null, percentAmount?: number|null ) => number } */
function AwardEscortWaypointExperience( pUser, fixedAmount, percentAmount )
{
	if( !CanReceiveNonCombatExperience( pUser ))
	{
		return 0;
	}

	return AwardNonCombatExperience( pUser, ResolveNonCombatExperience(
		pUser, fixedAmount, percentAmount, GetLevelXPSetting( "ESCORTWAYPOINTXPPERCENT", 3 )), EXPERIENCESOURCE_ESCORT );
}

/** Legacy message-board escort completion is now policy-owned by JS. */
function onEscortComplete( pUser, escortNpc )
{
	if( !CanReceiveNonCombatExperience( pUser ))
		return;
	AwardNonCombatExperience( pUser, ResolveNonCombatExperience( pUser, null, null,
		GetLevelXPSetting( "QUESTXPESCORT", 25 )), EXPERIENCESOURCE_ESCORT, escortNpc );
}

/** First entry to each region on each facet grants one persistent exploration reward. */
/** @type { ( entering: Character, region: number ) => void } */
function onEnterRegion( pEntering, regionEntered )
{
	if( !CanReceiveNonCombatExperience( pEntering ))
	{
		return;
	}

	regionEntered = parseInt( regionEntered, 10 );
	if( isNaN( regionEntered ) || regionEntered <= 0 )
	{
		return;
	}

	var discoveryTag = "LevelExplored_" + pEntering.worldnumber + "_" + regionEntered;
	if( pEntering.GetTag( discoveryTag ))
	{
		return;
	}

	// Mark the discovery before awarding XP so repeated region events cannot pay twice.
	pEntering.SetTag( discoveryTag, 1 );

	if( pEntering.socket != null )
	{
		var regionName = "region " + regionEntered;
		if( pEntering.region && pEntering.region.name )
		{
			regionName = pEntering.region.name;
		}
		pEntering.socket.SysMessage( "You discover " + regionName + "." );
	}

	AwardNonCombatExperience( pEntering, ResolveNonCombatExperience(
		pEntering, null, null, GetLevelXPSetting( "EXPLORATIONXPPERCENT", 2 )), EXPERIENCESOURCE_EXPLORATION );
}
