/// <reference path="../definitions.d.ts" />
// @ts-check

// Scripted ability kits and passive hooks for Warrior, Mage, Rogue and Ranger.
// Every entry point checks the level-system toggle so classic shards are inert.
const coreAbilityScriptId = 2515;
const levelSystemScriptId = 2509;

function GetWarriorClassId() { return GetLevelClassId( "WARRIOR" ); }
function GetMageClassId() { return GetLevelClassId( "MAGE" ); }
function GetRogueClassId() { return GetLevelClassId( "ROGUE" ); }
function GetRangerClassId() { return GetLevelClassId( "RANGER" ); }

function GetCoreAbilityClassId( abilityId )
{
	switch( Math.floor( abilityId / 1000 ))
	{
		case 1: return GetWarriorClassId();
		case 2: return GetMageClassId();
		case 3: return GetRogueClassId();
		case 4: return GetRangerClassId();
		default: return 0;
	}
}

const timerWarriorShieldWall = 100;
const timerWarriorLastStand = 101;
const timerMageManaShield = 200;
const timerMageTimeWard = 201;
const timerMageArcaneStorm = 202;
const timerRogueDeathMark = 300;
const timerRangerQuarry = 400;
const timerRangerAlphaExpire = 401;
const timerQueuedDamage = 900;

function IsActiveCoreClass( pUser, classId )
{
	return GetServerSetting( "LevelSystemEnabled" ) && ValidateObject( pUser ) && pUser.isChar &&
		!pUser.npc && !pUser.dead && pUser.levelClass == classId && pUser.socket != null;
}

function CommitCoreAbility( pUser, abilityId )
{
	return TriggerEvent( levelSystemScriptId, "CommitDeferredClassAbility", pUser, abilityId ) === true;
}

function IsCoreSafeZone( source, target )
{
	const sourceRegion = source.region;
	const targetRegion = target.region;
	return ( sourceRegion != null && sourceRegion.isSafeZone ) || ( targetRegion != null && targetRegion.isSafeZone );
}

function IsFriendlyCoreTarget( source, target )
{
	if( !ValidateObject( source ) || !ValidateObject( target ) || !target.isChar )
		return false;
	let effectiveTarget = target;
	if( target.npc && ValidateObject( target.owner ))
		effectiveTarget = target.owner;
	if( effectiveTarget.serial == source.serial )
		return true;
	const party = source.party;
	if( party == null )
		return false;
	for( let memberIndex = 0; memberIndex < party.memberCount; ++memberIndex )
	{
		const member = party.GetMember( memberIndex );
		if( ValidateObject( member ) && member.serial == effectiveTarget.serial )
			return true;
	}
	return false;
}

function IsValidCoreEnemy( source, target )
{
	return ValidateObject( target ) && target.isChar && !target.dead && target.vulnerable &&
		!IsFriendlyCoreTarget( source, target ) && !IsCoreSafeZone( source, target );
}

function GetCoreCharacterTarget( pSocket, target, maximumRange, classId )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 || !ValidateObject( target ) || !target.isChar )
		return null;
	const pUser = pSocket.currentChar;
	if( !IsActiveCoreClass( pUser, classId ) || target.worldnumber != pUser.worldnumber ||
		target.instanceID != pUser.instanceID || !pUser.InRange( target, maximumRange ) || !pUser.CanSee( target ))
	{
		pSocket.SysMessage( "That target is too far away or cannot be seen." );
		return null;
	}
	return target;
}

/** Dispatch an ability selected by the central level-system script. */
function UseCoreClassAbility( pUser, abilityId, abilityValue )
{
	const classId = GetCoreAbilityClassId( abilityId );
	if( classId == 0 || !IsActiveCoreClass( pUser, classId ))
		return false;
	const pSocket = pUser.socket;

	switch( abilityId )
	{
		case 1003:
			pSocket.CustomTarget( 0, "Which enemy do you challenge?", 1 );
			return "DEFERRED";
		case 1004:
			return ActivateShieldWall( pUser );
		case 1006:
			pSocket.CustomTarget( 1, "Which nearby enemy do you cleave?", 1 );
			return "DEFERRED";
		case 1007:
			return ActivateLastStand( pUser );
		case 1008:
			return ActivateAvatarOfWar( pUser );

		case 2003:
			return ActivateManaShield( pUser );
		case 2004:
			return ActivateFrostNova( pUser );
		case 2006:
			pSocket.CustomTarget( 2, "Which enemy should receive the chain arc?", 1 );
			return "DEFERRED";
		case 2007:
			return ActivateTimeWard( pUser );
		case 2008:
			return ActivateArcaneStorm( pUser );

		case 3003:
			pUser.SetInvisible( 2, 12000 );
			pUser.StaticEffect( 0x3728, 10, 10 );
			pUser.SoundEffect( 0x01FD, true );
			return true;
		case 3004:
			if( pUser.visible != 1 && pUser.visible != 2 )
			{
				pSocket.SysMessage( "You must be hidden to use Backstab." );
				return false;
			}
			pSocket.CustomTarget( 3, "Whom do you wish to backstab?", 1 );
			return "DEFERRED";
		case 3006:
			pSocket.CustomTarget( 4, "Whom do you wish to poison and cripple?", 1 );
			return "DEFERRED";
		case 3007:
			return ActivateFanOfKnives( pUser );
		case 3008:
			pSocket.CustomTarget( 5, "Whom do you wish to mark for death?", 1 );
			return "DEFERRED";

		case 4003:
			pSocket.CustomTarget( 6, "Which enemy is your quarry?", 1 );
			return "DEFERRED";
		case 4004:
			pSocket.CustomTarget( 7, "Which companion do you wish to mend?", 2 );
			return "DEFERRED";
		case 4006:
			pSocket.CustomTarget( 8, "Which enemy do you wish to snare?", 1 );
			return "DEFERRED";
		case 4007:
			pSocket.CustomTarget( 9, "Where should your volley strike?", 1 );
			return "DEFERRED";
		case 4008:
			return CallAlphaCompanion( pUser );
		default:
			pSocket.SysMessage( "That class ability is not defined." );
			return false;
	}
}

function ActivateShieldWall( pUser )
{
	if( Number( pUser.GetTag( "warriorShieldWallExpires" ) || 0 ) > GetCurrentClock() )
	{
		pUser.socket.SysMessage( "Shield Wall is already active." );
		return false;
	}
	pUser.SetTag( "warriorShieldWallExpires", ( GetCurrentClock() + 30000 ).toString() );
	pUser.SetTag( "warriorShieldWallCharges", 3 + Math.floor( pUser.level / 20 ));
	pUser.StartTimer( 30000, timerWarriorShieldWall, coreAbilityScriptId );
	pUser.StaticEffect( 0x375A, 10, 20 );
	pUser.SoundEffect( 0x01F7, true );
	return true;
}

function ActivateLastStand( pUser )
{
	if( pUser.health * 100 > pUser.maxhp * 40 )
	{
		pUser.socket.SysMessage( "Last Stand can only be used below 40% health." );
		return false;
	}
	pUser.Heal( Math.max( 1, Math.floor( pUser.maxhp * 0.35 )), pUser );
	pUser.stamina = Math.min( pUser.maxstamina, pUser.stamina + 30 );
	pUser.UpdateStats( 2 );
	pUser.SetTag( "warriorLastStandExpires", ( GetCurrentClock() + 20000 ).toString() );
	pUser.SetTag( "warriorLastStandCharges", 1 );
	pUser.StartTimer( 20000, timerWarriorLastStand, coreAbilityScriptId );
	pUser.StaticEffect( 0x376A, 10, 20 );
	return true;
}

function ActivateAvatarOfWar( pUser )
{
	if( pUser.GetTempEffect( 11 ))
	{
		pUser.socket.SysMessage( "A powerful attribute effect is already active." );
		return false;
	}
	const bonus = 10 + Math.floor( pUser.level / 10 );
	DoTempEffect( 0, null, pUser, 11, bonus, 60, 0 );
	pUser.health = pUser.maxhp;
	pUser.stamina = pUser.maxstamina;
	pUser.UpdateStats( 0 );
	pUser.UpdateStats( 2 );
	pUser.StaticEffect( 0x375A, 10, 30 );
	pUser.SoundEffect( 0x01F2, true );
	return true;
}

function ActivateManaShield( pUser )
{
	if( Number( pUser.GetTag( "mageManaShieldExpires" ) || 0 ) > GetCurrentClock() )
	{
		pUser.socket.SysMessage( "Mana Shield is already active." );
		return false;
	}
	pUser.SetTag( "mageManaShieldExpires", ( GetCurrentClock() + 20000 ).toString() );
	pUser.StartTimer( 20000, timerMageManaShield, coreAbilityScriptId );
	pUser.StaticEffect( 0x375A, 10, 20 );
	return true;
}

function ActivateFrostNova( pUser )
{
	AreaCharacterFunction( "FrostNovaTarget", pUser, 5 );
	pUser.StaticEffect( 0x376A, 10, 20 );
	pUser.SoundEffect( 0x0204, true );
	return true;
}

function FrostNovaTarget( pMage, target )
{
	if( !IsActiveCoreClass( pMage, GetMageClassId() ) || !IsValidCoreEnemy( pMage, target ))
		return false;
	target.Damage( 10 + Math.floor( pMage.level / 2 ), 4, pMage, true );
	DoTempEffect( 0, pMage, target, 1, 0, Math.min( 6, 2 + Math.floor( pMage.level / 15 )), 0 );
	target.StaticEffect( 0x374A, 10, 15 );
	return true;
}

function ActivateTimeWard( pUser )
{
	if( Number( pUser.GetTag( "mageTimeWardExpires" ) || 0 ) > GetCurrentClock() )
	{
		pUser.socket.SysMessage( "Time Ward is already active." );
		return false;
	}
	pUser.SetTag( "mageTimeWardExpires", ( GetCurrentClock() + 30000 ).toString() );
	pUser.SetTag( "mageTimeWardCharges", 3 );
	pUser.StartTimer( 30000, timerMageTimeWard, coreAbilityScriptId );
	pUser.StaticEffect( 0x375A, 10, 20 );
	return true;
}

function ActivateArcaneStorm( pUser )
{
	if( Number( pUser.GetTag( "mageArcaneStormTicks" ) || 0 ) > 0 )
	{
		pUser.socket.SysMessage( "Your Arcane Storm is already active." );
		return false;
	}
	pUser.SetTag( "mageArcaneStormTicks", 5 );
	pUser.StartTimer( 100, timerMageArcaneStorm, coreAbilityScriptId );
	return true;
}

function ArcaneStormTarget( pMage, target )
{
	if( !IsActiveCoreClass( pMage, GetMageClassId() ) || !IsValidCoreEnemy( pMage, target ))
		return false;
	target.Damage( 10 + Math.floor( pMage.level / 3 ), 5, pMage, true );
	target.StaticEffect( 0x374A, 10, 12 );
	return true;
}

function ActivateFanOfKnives( pUser )
{
	AreaCharacterFunction( "FanOfKnivesTarget", pUser, 4 );
	pUser.StaticEffect( 0x3728, 10, 15 );
	pUser.SoundEffect( 0x0239, true );
	return true;
}

function FanOfKnivesTarget( pRogue, target )
{
	if( !IsActiveCoreClass( pRogue, GetRogueClassId() ) || !IsValidCoreEnemy( pRogue, target ))
		return false;
	target.Damage( 14 + Math.floor( pRogue.level / 2 ), 1, pRogue, true );
	target.StaticEffect( 0x3728, 10, 10 );
	return true;
}

function HasAlphaCompanion( pUser )
{
	const followers = pUser.GetFollowerList();
	for( let followerIndex = 0; followerIndex < followers.length; ++followerIndex )
	{
		const follower = followers[followerIndex];
		if( ValidateObject( follower ) && follower.GetTag( "rangerAlpha" ))
			return true;
	}
	return false;
}

function CallAlphaCompanion( pUser )
{
	if( HasAlphaCompanion( pUser ))
	{
		pUser.socket.SysMessage( "Your alpha companion is already at your side." );
		return false;
	}
	const maxControlSlots = Number( GetServerSetting( "MaxControlSlots" ));
	const maxFollowers = Number( GetServerSetting( "MaxFollowers" ));
	if(( maxControlSlots > 0 && pUser.controlSlotsUsed + 1 > maxControlSlots ) ||
		( maxControlSlots <= 0 && maxFollowers > 0 && pUser.followerCount + 1 > maxFollowers ))
	{
		pUser.socket.SysMessage( "You cannot control another companion." );
		return false;
	}

	const alpha = SpawnNPC( "druid_summoned_wolf", pUser.x, pUser.y, pUser.z,
		pUser.worldnumber, pUser.instanceID, false );
	if( !ValidateObject( alpha ))
		return false;
	alpha.name = "an alpha wolf";
	alpha.owner = pUser;
	alpha.wandertype = 0;
	alpha.aitype = 0;
	alpha.tamed = true;
	alpha.loyalty = 100;
	alpha.willhunger = false;
	alpha.willthirst = false;
	alpha.isDispellable = true;
	alpha.shouldSave = false;
	alpha.SetTag( "rangerAlpha", 1 );
	alpha.SetTag( "rangerAlphaOwner", pUser.serial.toString() );
	alpha.AddScriptTrigger( coreAbilityScriptId );
	if( maxControlSlots > 0 )
		pUser.controlSlotsUsed += alpha.controlSlots;
	pUser.AddFollower( alpha );
	alpha.Follow( pUser );
	alpha.StartTimer( 120000, timerRangerAlphaExpire, coreAbilityScriptId );
	alpha.StaticEffect( 0x3728, 10, 15 );
	return true;
}

/** Warrior Challenge. */
function onCallback0( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 8, GetWarriorClassId() );
	if( targetChar == null ) return;
	if( !targetChar.npc || targetChar.tamed || !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Challenge requires an uncontrolled hostile creature." );
		return;
	}
	if( !CommitCoreAbility( pUser, 1003 )) return;
	targetChar.InitiateCombat( pUser );
	pUser.InitiateCombat( targetChar );
	targetChar.StaticEffect( 0x375A, 10, 15 );
}

/** Warrior Cleaving Strike. */
function onCallback1( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 2, GetWarriorClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Cleaving Strike requires a nearby hostile target." );
		return;
	}
	if( !CommitCoreAbility( pUser, 1006 )) return;
	targetChar.Damage( 20 + Math.floor( pUser.level * 0.8 ), 1, pUser, true );
	targetChar.StaticEffect( 0x3728, 10, 12 );
	pUser.InitiateCombat( targetChar );
}

/** Mage Chain Arc. */
function onCallback2( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 12, GetMageClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Chain Arc requires a hostile target outside a safe area." );
		return;
	}
	if( !CommitCoreAbility( pUser, 2006 )) return;
	targetChar.Damage( 24 + Math.floor( pUser.level / 2 ), 5, pUser, true );
	targetChar.StaticEffect( 0x3818, 10, 15 );
	AreaCharacterFunction( "ChainArcTarget", targetChar, 4, pSocket );
	pUser.InitiateCombat( targetChar );
}

function ChainArcTarget( primaryTarget, target, pSocket )
{
	const pMage = pSocket == null ? null : pSocket.currentChar;
	if( !IsActiveCoreClass( pMage, GetMageClassId() ) || !ValidateObject( target ) || target.serial == primaryTarget.serial ||
		!IsValidCoreEnemy( pMage, target ))
		return false;
	target.Damage( 12 + Math.floor( pMage.level / 4 ), 5, pMage, true );
	target.StaticEffect( 0x3818, 10, 12 );
	return true;
}

/** Rogue Backstab. */
function onCallback3( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 2, GetRogueClassId() );
	if( targetChar == null ) return;
	if(( pUser.visible != 1 && pUser.visible != 2 ) || !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Backstab requires you to be hidden beside a hostile target." );
		return;
	}
	if( !CommitCoreAbility( pUser, 3004 )) return;
	pUser.visible = 0;
	pUser.stealth = -1;
	targetChar.Damage( 30 + pUser.level, 1, pUser, true );
	targetChar.StaticEffect( 0x3728, 10, 12 );
	pUser.InitiateCombat( targetChar );
}

/** Rogue Crippling Poison. */
function onCallback4( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 2, GetRogueClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Crippling Poison requires a nearby hostile target." );
		return;
	}
	if( !CommitCoreAbility( pUser, 3006 )) return;
	targetChar.Damage( 12 + Math.floor( pUser.level / 2 ), 7, pUser, true );
	targetChar.SetPoisoned( pUser.level >= 45 ? 3 : 2, 30000, pUser );
	targetChar.stamina = Math.max( 0, targetChar.stamina - ( 15 + Math.floor( pUser.level / 3 )));
	targetChar.UpdateStats( 2 );
	pUser.InitiateCombat( targetChar );
}

/** Rogue Death Mark. */
function onCallback5( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 2, GetRogueClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ) || Number( targetChar.GetTag( "rogueDeathMarkExpires" ) || 0 ) > GetCurrentClock() )
	{
		pSocket.SysMessage( "That target cannot receive another Death Mark yet." );
		return;
	}
	if( !CommitCoreAbility( pUser, 3008 )) return;
	targetChar.SetTag( "rogueDeathMarkCaster", pUser.serial.toString() );
	targetChar.SetTag( "rogueDeathMarkExpires", ( GetCurrentClock() + 5000 ).toString() );
	targetChar.AddScriptTrigger( coreAbilityScriptId );
	targetChar.StartTimer( 5000, timerRogueDeathMark, coreAbilityScriptId );
	targetChar.StaticEffect( 0x374A, 10, 20 );
	pUser.InitiateCombat( targetChar );
}

/** Ranger Mark Quarry. */
function onCallback6( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 12, GetRangerClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ) || Number( targetChar.GetTag( "rangerQuarryExpires" ) || 0 ) > GetCurrentClock() )
	{
		pSocket.SysMessage( "That target cannot be marked as your quarry." );
		return;
	}
	if( !CommitCoreAbility( pUser, 4003 )) return;
	targetChar.SetTag( "rangerQuarryCaster", pUser.serial.toString() );
	targetChar.SetTag( "rangerQuarryExpires", ( GetCurrentClock() + 30000 ).toString() );
	targetChar.AddScriptTrigger( coreAbilityScriptId );
	targetChar.StartTimer( 30000, timerRangerQuarry, coreAbilityScriptId );
	targetChar.StaticEffect( 0x375A, 10, 15 );
}

/** Ranger Mend Companion. */
function onCallback7( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 12, GetRangerClassId() );
	if( targetChar == null ) return;
	if( !targetChar.npc || targetChar.dead || !ValidateObject( targetChar.owner ) || targetChar.owner.serial != pUser.serial )
	{
		pSocket.SysMessage( "Mend Companion can only heal one of your living followers." );
		return;
	}
	if( targetChar.health >= targetChar.maxhp )
	{
		pSocket.SysMessage( "That companion is already at full health." );
		return;
	}
	if( !CommitCoreAbility( pUser, 4004 )) return;
	targetChar.Heal( 25 + pUser.level, pUser );
	targetChar.SetPoisoned( 0, 0 );
	targetChar.StaticEffect( 0x376A, 10, 15 );
}

/** Ranger Snare. */
function onCallback8( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 12, GetRangerClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Snare requires a hostile target outside a safe area." );
		return;
	}
	if( !CommitCoreAbility( pUser, 4006 )) return;
	DoTempEffect( 0, pUser, targetChar, 1, 0, 5 + Math.floor( pUser.level / 25 ), 0 );
	targetChar.Damage( 8 + Math.floor( pUser.level / 3 ), 1, pUser, true );
	targetChar.StaticEffect( 0x376A, 10, 15 );
	pUser.InitiateCombat( targetChar );
}

/** Ranger Volley. */
function onCallback9( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetCoreCharacterTarget( pSocket, target, 12, GetRangerClassId() );
	if( targetChar == null ) return;
	if( !IsValidCoreEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Volley requires a hostile target outside a safe area." );
		return;
	}
	if( !CommitCoreAbility( pUser, 4007 )) return;
	targetChar.Damage( 24 + Math.floor( pUser.level / 2 ), 1, pUser, true );
	AreaCharacterFunction( "VolleyTarget", targetChar, 3, pSocket );
	targetChar.StaticEffect( 0x3728, 10, 15 );
	pUser.InitiateCombat( targetChar );
}

function VolleyTarget( primaryTarget, target, pSocket )
{
	const pRanger = pSocket == null ? null : pSocket.currentChar;
	if( !IsActiveCoreClass( pRanger, GetRangerClassId() ) || !ValidateObject( target ) || target.serial == primaryTarget.serial ||
		!IsValidCoreEnemy( pRanger, target ))
		return false;
	target.Damage( 12 + Math.floor( pRanger.level / 4 ), 1, pRanger, true );
	target.StaticEffect( 0x3728, 10, 10 );
	return true;
}

function QueueCoreBonusDamage( target, caster, damage, damageType )
{
	if( !ValidateObject( target ) || !ValidateObject( caster ) || damage <= 0 )
		return;
	const pendingDamage = Number( target.GetTempTag( "coreQueuedDamage" ) || 0 );
	target.SetTempTag( "coreQueuedDamage", pendingDamage + damage );
	target.SetTempTag( "coreQueuedCaster", caster.serial.toString() );
	target.SetTempTag( "coreQueuedDamageType", damageType );
	if( pendingDamage == 0 )
		target.StartTimer( 1, timerQueuedDamage, coreAbilityScriptId );
}

/** Passive class defenses and target-side vulnerability hooks. */
function onDamage( damaged, attacker, damageValue, damageType )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( damaged ) || damageValue <= 0 )
		return true;

	if( !damaged.npc && damaged.levelClass == GetWarriorClassId() )
	{
		let lastStandCharges = Number( damaged.GetTag( "warriorLastStandCharges" ) || 0 );
		if( Number( damaged.GetTag( "warriorLastStandExpires" ) || 0 ) > GetCurrentClock() && lastStandCharges > 0 )
		{
			damaged.SetTag( "warriorLastStandCharges", null );
			damaged.StaticEffect( 0x375A, 10, 15 );
			return false;
		}

		let shieldCharges = Number( damaged.GetTag( "warriorShieldWallCharges" ) || 0 );
		if( Number( damaged.GetTag( "warriorShieldWallExpires" ) || 0 ) > GetCurrentClock() && shieldCharges > 0 && RandomNumber( 1, 100 ) <= 40 )
		{
			shieldCharges--;
			damaged.SetTag( "warriorShieldWallCharges", shieldCharges > 0 ? shieldCharges : null );
			damaged.StaticEffect( 0x375A, 10, 12 );
			return false;
		}
		if( damaged.level >= 25 && damaged.health * 100 <= damaged.maxhp * 35 && RandomNumber( 1, 100 ) <= 15 )
		{
			damaged.StaticEffect( 0x375A, 10, 12 );
			return false;
		}
	}
	else if( !damaged.npc && damaged.levelClass == GetMageClassId() )
	{
		let timeWardCharges = Number( damaged.GetTag( "mageTimeWardCharges" ) || 0 );
		if( Number( damaged.GetTag( "mageTimeWardExpires" ) || 0 ) > GetCurrentClock() && timeWardCharges > 0 )
		{
			timeWardCharges--;
			damaged.SetTag( "mageTimeWardCharges", timeWardCharges > 0 ? timeWardCharges : null );
			damaged.StaticEffect( 0x375A, 10, 15 );
			return false;
		}
		if( Number( damaged.GetTag( "mageManaShieldExpires" ) || 0 ) > GetCurrentClock() )
		{
			const manaCost = Math.max( 1, Math.ceil( damageValue / 2 ));
			if( damaged.mana >= manaCost )
			{
				damaged.mana -= manaCost;
				damaged.UpdateStats( 1 );
				damaged.StaticEffect( 0x375A, 10, 12 );
				return false;
			}
		}
		if( damaged.level >= 25 && damaged.mana < damaged.maxmana && RandomNumber( 1, 100 ) <= 20 )
		{
			damaged.mana = Math.min( damaged.maxmana, damaged.mana + 5 + Math.floor( damaged.level / 10 ));
			damaged.UpdateStats( 1 );
		}
	}
	else if( !damaged.npc && damaged.levelClass == GetRogueClassId() && damaged.level >= 25 && RandomNumber( 1, 100 ) <= 12 )
	{
		damaged.StaticEffect( 0x3728, 10, 10 );
		return false;
	}
	else if( !damaged.npc && damaged.levelClass == GetRangerClassId() && damaged.level >= 25 && damaged.stamina < damaged.maxstamina && RandomNumber( 1, 100 ) <= 20 )
	{
		damaged.stamina = Math.min( damaged.maxstamina, damaged.stamina + 5 );
		damaged.UpdateStats( 2 );
	}

	const quarryExpires = Number( damaged.GetTag( "rangerQuarryExpires" ) || 0 );
	if( quarryExpires > GetCurrentClock() && !damaged.GetTempTag( "coreBonusDamageGuard" ) && ValidateObject( attacker ))
	{
		const pRanger = CalcCharFromSer( Number( damaged.GetTag( "rangerQuarryCaster" ) || 0 ));
		if( IsActiveCoreClass( pRanger, GetRangerClassId() ) && attacker.serial == pRanger.serial )
			QueueCoreBonusDamage( damaged, pRanger, Math.max( 1, Math.floor( damageValue / 5 )), damageType );
	}
	return true;
}

function ClearCoreTag( target, tagName )
{
	if( ValidateObject( target ))
		target.SetTag( tagName, null );
}

function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ))
		return;

	if( timerID == timerRangerAlphaExpire && timerObj.isChar )
	{
		if( timerObj.GetTag( "rangerAlpha" ))
		{
			timerObj.StaticEffect( 0x3728, 10, 10 );
			timerObj.Delete();
		}
		return;
	}
	if( !timerObj.isChar )
		return;

	if( timerID == timerWarriorShieldWall )
	{
		ClearCoreTag( timerObj, "warriorShieldWallExpires" );
		ClearCoreTag( timerObj, "warriorShieldWallCharges" );
		return;
	}
	if( timerID == timerWarriorLastStand )
	{
		ClearCoreTag( timerObj, "warriorLastStandExpires" );
		ClearCoreTag( timerObj, "warriorLastStandCharges" );
		return;
	}
	if( timerID == timerMageManaShield )
	{
		ClearCoreTag( timerObj, "mageManaShieldExpires" );
		return;
	}
	if( timerID == timerMageTimeWard )
	{
		ClearCoreTag( timerObj, "mageTimeWardExpires" );
		ClearCoreTag( timerObj, "mageTimeWardCharges" );
		return;
	}
	if( timerID == timerMageArcaneStorm )
	{
		let ticks = Number( timerObj.GetTag( "mageArcaneStormTicks" ) || 0 );
		if( ticks <= 0 || !IsActiveCoreClass( timerObj, GetMageClassId() ))
		{
			ClearCoreTag( timerObj, "mageArcaneStormTicks" );
			return;
		}
		AreaCharacterFunction( "ArcaneStormTarget", timerObj, 6 );
		timerObj.StaticEffect( 0x374A, 10, 15 );
		ticks--;
		if( ticks > 0 )
		{
			timerObj.SetTag( "mageArcaneStormTicks", ticks );
			timerObj.StartTimer( 2000, timerMageArcaneStorm, coreAbilityScriptId );
		}
		else
			ClearCoreTag( timerObj, "mageArcaneStormTicks" );
		return;
	}
	if( timerID == timerRogueDeathMark )
	{
		const pRogue = CalcCharFromSer( Number( timerObj.GetTag( "rogueDeathMarkCaster" ) || 0 ));
		ClearCoreTag( timerObj, "rogueDeathMarkCaster" );
		ClearCoreTag( timerObj, "rogueDeathMarkExpires" );
		if( IsActiveCoreClass( pRogue, GetRogueClassId() ) && !timerObj.dead && !IsCoreSafeZone( pRogue, timerObj ))
		{
			timerObj.Damage( 45 + pRogue.level, 7, pRogue, true );
			timerObj.StaticEffect( 0x374A, 10, 20 );
		}
		return;
	}
	if( timerID == timerRangerQuarry )
	{
		ClearCoreTag( timerObj, "rangerQuarryCaster" );
		ClearCoreTag( timerObj, "rangerQuarryExpires" );
		return;
	}
	if( timerID == timerQueuedDamage )
	{
		const damage = Number( timerObj.GetTempTag( "coreQueuedDamage" ) || 0 );
		const damageType = Number( timerObj.GetTempTag( "coreQueuedDamageType" ) || 1 );
		const caster = CalcCharFromSer( Number( timerObj.GetTempTag( "coreQueuedCaster" ) || 0 ));
		timerObj.SetTempTag( "coreQueuedDamage", null );
		timerObj.SetTempTag( "coreQueuedDamageType", null );
		timerObj.SetTempTag( "coreQueuedCaster", null );
		if( damage > 0 && !timerObj.dead && ValidateObject( caster ) && GetServerSetting( "LevelSystemEnabled" ))
		{
			timerObj.SetTempTag( "coreBonusDamageGuard", 1 );
			timerObj.Damage( damage, damageType, caster, false );
			timerObj.SetTempTag( "coreBonusDamageGuard", null );
		}
	}
}
