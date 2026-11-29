/// <reference path="../definitions.d.ts" />
// @ts-check

// Scripted mastery songs for class 7 in dfndata/race/classes.dfn. The icon art
// IDs match ClassicUO's bard mastery definitions (0x945 through 0x94A).
const bardClassId = 7;
const bardScriptId = 2514;
const levelSystemScriptId = 2509;

const bardTimerPerseverance = 100;
const bardTimerTribulation = 110;
const bardTimerDespair = 120;
const bardTimerTribulationDamage = 130;

function IsActiveBard( pUser )
{
	return GetServerSetting( "LevelSystemEnabled" ) && ValidateObject( pUser ) && pUser.isChar &&
		!pUser.npc && !pUser.dead && pUser.levelClass == bardClassId && pUser.socket != null;
}

function CommitBardAbility( pUser, abilityId )
{
	return TriggerEvent( levelSystemScriptId, "CommitDeferredClassAbility", pUser, abilityId ) === true;
}

function GetBardInstrument( pUser )
{
	const instrument = CalcItemFromSer( Number( pUser.GetTempTag( "lastInstrument" ) || 0 ));
	if( !ValidateObject( instrument ))
		return null;
	if( ValidateObject( instrument.container ))
	{
		const rootContainer = FindRootContainer( instrument, 0 );
		return ValidateObject( rootContainer ) && rootContainer == pUser.pack ? instrument : null;
	}
	return pUser.InRange( instrument, 3 ) ? instrument : null;
}

function RequireBardInstrument( pUser )
{
	const instrument = GetBardInstrument( pUser );
	if( !ValidateObject( instrument ) && pUser.socket != null )
		pUser.socket.SysMessage( "You need an instrument. Double-click one first to select it." );
	return instrument;
}

function PlayBardInstrument( pUser, instrument, wellPlayed )
{
	if( pUser.socket == null || !ValidateObject( instrument ))
		return;
	let soundId = 0;
	switch( instrument.id )
	{
		case 0x0E9C: soundId = wellPlayed ? 0x0038 : 0x0039; break;
		case 0x0E9D:
		case 0x0E9E: soundId = wellPlayed ? 0x0052 : 0x0053; break;
		case 0x0EB1: soundId = wellPlayed ? 0x0043 : 0x0044; break;
		case 0x0EB2: soundId = wellPlayed ? 0x0045 : 0x0046; break;
		case 0x0EB3:
		case 0x0EB4: soundId = wellPlayed ? 0x004C : 0x004D; break;
		case 0x2805:
		case 0x2807: soundId = wellPlayed ? 0x0504 : 0x0503; break;
		default: break;
	}
	if( soundId > 0 )
		pUser.socket.SoundEffect( soundId, true );
}

function IsBardFriendlyTarget( pBard, target )
{
	if( !ValidateObject( pBard ) || !ValidateObject( target ) || !target.isChar )
		return false;
	let effectiveTarget = target;
	if( target.npc && ValidateObject( target.owner ))
		effectiveTarget = target.owner;
	if( effectiveTarget.serial == pBard.serial )
		return true;

	const party = pBard.party;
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

function IsBardSafeZone( pBard, target )
{
	const bardRegion = pBard.region;
	const targetRegion = target.region;
	return ( bardRegion != null && bardRegion.isSafeZone ) || ( targetRegion != null && targetRegion.isSafeZone );
}

function IsValidBardEnemy( pBard, target )
{
	return ValidateObject( target ) && !target.dead && target.vulnerable &&
		!IsBardFriendlyTarget( pBard, target ) && !IsBardSafeZone( pBard, target );
}

function GetBardCharacterTarget( pSocket, target, maximumRange )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 || !ValidateObject( target ) || !target.isChar )
		return null;
	const pUser = pSocket.currentChar;
	if( !IsActiveBard( pUser ) || target.worldnumber != pUser.worldnumber || target.instanceID != pUser.instanceID ||
		!pUser.InRange( target, maximumRange ) || !pUser.CanSee( target ))
	{
		pSocket.SysMessage( "That target is too far away or cannot be seen." );
		return null;
	}
	return target;
}

/** Dispatch a Bard ability selected by the central level-system script. */
function UseBardAbility( pUser, abilityId, abilityValue )
{
	if( !IsActiveBard( pUser ))
		return false;
	const instrument = RequireBardInstrument( pUser );
	if( !ValidateObject( instrument ))
		return false;

	switch( abilityId )
	{
		case 7001:
			return PlayInspire( pUser, instrument );
		case 7002:
			return PlayInvigorate( pUser, instrument );
		case 7003:
			pUser.socket.CustomTarget( 0, "Whom do you wish to strengthen with Resilience?", 2 );
			return "DEFERRED";
		case 7004:
			pUser.socket.CustomTarget( 1, "Whom do you wish to protect with Perseverance?", 2 );
			return "DEFERRED";
		case 7005:
			pUser.socket.CustomTarget( 2, "Whom do you wish to afflict with Tribulation?", 1 );
			return "DEFERRED";
		case 7006:
			pUser.socket.CustomTarget( 3, "Whom do you wish to overwhelm with Despair?", 1 );
			return "DEFERRED";
		default:
			pUser.socket.SysMessage( "That Bard song is not defined." );
			return false;
	}
}

function PlayInspire( pUser, instrument )
{
	PlayBardInstrument( pUser, instrument, true );
	AreaCharacterFunction( "InspireTarget", pUser, 10 );
	pUser.StaticEffect( 0x375A, 10, 15 );
	return true;
}

function InspireTarget( pBard, target )
{
	if( !IsActiveBard( pBard ) || !ValidateObject( target ) || target.dead ||
		!IsBardFriendlyTarget( pBard, target ) || target.GetTempEffect( 11 ))
		return false;
	const statBonus = 3 + Math.floor( pBard.level / 10 );
	DoTempEffect( 0, null, target, 11, statBonus, 45, 0 );
	target.StaticEffect( 0x375A, 10, 12 );
	return true;
}

function PlayInvigorate( pUser, instrument )
{
	PlayBardInstrument( pUser, instrument, true );
	AreaCharacterFunction( "InvigorateTarget", pUser, 10 );
	pUser.StaticEffect( 0x376A, 10, 15 );
	return true;
}

function InvigorateTarget( pBard, target )
{
	if( !IsActiveBard( pBard ) || !ValidateObject( target ) || target.dead || !IsBardFriendlyTarget( pBard, target ))
		return false;
	const restored = 15 + Math.floor( pBard.level * 0.7 );
	if( target.health < target.maxhp )
		target.Heal( restored, pBard );
	target.stamina = Math.min( target.maxstamina, target.stamina + restored );
	target.mana = Math.min( target.maxmana, target.mana + Math.floor( restored / 2 ));
	target.UpdateStats( 1 );
	target.UpdateStats( 2 );
	target.StaticEffect( 0x376A, 10, 12 );
	return true;
}

/** Resilience. */
function onCallback0( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetBardCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( targetChar.dead || !IsBardFriendlyTarget( pUser, targetChar ))
	{
		pSocket.SysMessage( "Resilience may only strengthen you, a party member, or a follower." );
		return;
	}
	const instrument = RequireBardInstrument( pUser );
	if( !ValidateObject( instrument ) || !CommitBardAbility( pUser, 7003 ))
		return;
	PlayBardInstrument( pUser, instrument, true );
	targetChar.SetPoisoned( 0, 0 );
	targetChar.ReverseTempEffect( 1 );
	targetChar.ReverseTempEffect( 3 );
	targetChar.ReverseTempEffect( 4 );
	targetChar.ReverseTempEffect( 5 );
	targetChar.ReverseTempEffect( 12 );
	const restored = 10 + Math.floor( pUser.level / 2 );
	targetChar.Heal( restored, pUser );
	targetChar.stamina = Math.min( targetChar.maxstamina, targetChar.stamina + restored );
	targetChar.UpdateStats( 2 );
	targetChar.StaticEffect( 0x373A, 10, 20 );
}

/** Perseverance. */
function onCallback1( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetBardCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( targetChar.dead || !IsBardFriendlyTarget( pUser, targetChar ))
	{
		pSocket.SysMessage( "Perseverance may only protect you, a party member, or a follower." );
		return;
	}
	if( Number( targetChar.GetTag( "bardPerseveranceExpires" ) || 0 ) > GetCurrentClock() )
	{
		pSocket.SysMessage( "That target is already protected by Perseverance." );
		return;
	}
	const instrument = RequireBardInstrument( pUser );
	if( !ValidateObject( instrument ) || !CommitBardAbility( pUser, 7004 ))
		return;
	PlayBardInstrument( pUser, instrument, true );
	targetChar.SetTag( "bardPerseveranceExpires", ( GetCurrentClock() + 45000 ).toString() );
	targetChar.SetTag( "bardPerseveranceCharges", 2 + Math.floor( pUser.level / 20 ));
	targetChar.AddScriptTrigger( bardScriptId );
	targetChar.StartTimer( 45000, bardTimerPerseverance, bardScriptId );
	targetChar.StaticEffect( 0x375A, 10, 20 );
}

/** Tribulation. */
function onCallback2( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetBardCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidBardEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Tribulation requires a hostile target outside a safe area." );
		return;
	}
	if( Number( targetChar.GetTag( "bardTribulationExpires" ) || 0 ) > GetCurrentClock() )
	{
		pSocket.SysMessage( "That target is already suffering Tribulation." );
		return;
	}
	const instrument = RequireBardInstrument( pUser );
	if( !ValidateObject( instrument ) || !CommitBardAbility( pUser, 7005 ))
		return;
	PlayBardInstrument( pUser, instrument, true );
	targetChar.SetTag( "bardTribulationExpires", ( GetCurrentClock() + 30000 ).toString() );
	targetChar.SetTag( "bardTribulationCaster", pUser.serial.toString() );
	targetChar.AddScriptTrigger( bardScriptId );
	targetChar.StartTimer( 30000, bardTimerTribulation, bardScriptId );
	targetChar.StaticEffect( 0x374A, 10, 20 );
	pUser.InitiateCombat( targetChar );
}

/** Despair. */
function onCallback3( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetBardCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidBardEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Despair requires a hostile target outside a safe area." );
		return;
	}
	if( Number( targetChar.GetTag( "bardDespairTicks" ) || 0 ) > 0 )
	{
		pSocket.SysMessage( "That target is already overwhelmed by Despair." );
		return;
	}
	const instrument = RequireBardInstrument( pUser );
	if( !ValidateObject( instrument ) || !CommitBardAbility( pUser, 7006 ))
		return;
	PlayBardInstrument( pUser, instrument, true );
	targetChar.SetTag( "bardDespairCaster", pUser.serial.toString() );
	targetChar.SetTag( "bardDespairTicks", 8 );
	targetChar.AddScriptTrigger( bardScriptId );
	targetChar.StartTimer( 2000, bardTimerDespair, bardScriptId );
	targetChar.StaticEffect( 0x374A, 10, 20 );
	pUser.InitiateCombat( targetChar );
}

function ClearBardTag( target, tagName )
{
	if( ValidateObject( target ))
		target.SetTag( tagName, null );
}

/** Damage hooks for Perseverance's wards and Tribulation's vulnerability. */
function onDamage( damaged, attacker, damageValue, damageType )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( damaged ) || damageValue <= 0 )
		return true;

	const perseveranceExpires = Number( damaged.GetTag( "bardPerseveranceExpires" ) || 0 );
	let perseveranceCharges = Number( damaged.GetTag( "bardPerseveranceCharges" ) || 0 );
	if( perseveranceExpires > GetCurrentClock() && perseveranceCharges > 0 && RandomNumber( 1, 100 ) <= 35 )
	{
		perseveranceCharges--;
		damaged.SetTag( "bardPerseveranceCharges", perseveranceCharges > 0 ? perseveranceCharges : null );
		damaged.StaticEffect( 0x375A, 10, 15 );
		if( damaged.socket != null )
			damaged.socket.SysMessage( "Perseverance turns aside the attack." );
		return false;
	}

	const tribulationExpires = Number( damaged.GetTag( "bardTribulationExpires" ) || 0 );
	if( tribulationExpires > GetCurrentClock() && !damaged.GetTempTag( "bardTribulationGuard" ))
	{
		const pBard = CalcCharFromSer( Number( damaged.GetTag( "bardTribulationCaster" ) || 0 ));
		if( IsActiveBard( pBard ))
		{
			const extraDamage = Math.max( 1, Math.floor( damageValue / 4 ));
			const pendingDamage = Number( damaged.GetTempTag( "bardTribulationDamage" ) || 0 );
			damaged.SetTempTag( "bardTribulationDamage", pendingDamage + extraDamage );
			if( pendingDamage == 0 )
				damaged.StartTimer( 1, bardTimerTribulationDamage, bardScriptId );
		}
	}
	return true;
}

function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ) || !timerObj.isChar )
		return;

	if( timerID == bardTimerPerseverance )
	{
		ClearBardTag( timerObj, "bardPerseveranceExpires" );
		ClearBardTag( timerObj, "bardPerseveranceCharges" );
		return;
	}
	if( timerID == bardTimerTribulation )
	{
		ClearBardTag( timerObj, "bardTribulationExpires" );
		ClearBardTag( timerObj, "bardTribulationCaster" );
		return;
	}
	if( timerID == bardTimerTribulationDamage )
	{
		const extraDamage = Number( timerObj.GetTempTag( "bardTribulationDamage" ) || 0 );
		timerObj.SetTempTag( "bardTribulationDamage", null );
		const pBard = CalcCharFromSer( Number( timerObj.GetTag( "bardTribulationCaster" ) || 0 ));
		if( extraDamage > 0 && !timerObj.dead && IsActiveBard( pBard ))
		{
			timerObj.SetTempTag( "bardTribulationGuard", 1 );
			timerObj.Damage( extraDamage, 5, pBard, false );
			timerObj.SetTempTag( "bardTribulationGuard", null );
		}
		return;
	}
	if( timerID != bardTimerDespair )
		return;

	let remainingTicks = Number( timerObj.GetTag( "bardDespairTicks" ) || 0 );
	const pBard = CalcCharFromSer( Number( timerObj.GetTag( "bardDespairCaster" ) || 0 ));
	if( !GetServerSetting( "LevelSystemEnabled" ) || remainingTicks <= 0 || !IsActiveBard( pBard ) || timerObj.dead )
	{
		ClearBardTag( timerObj, "bardDespairTicks" );
		ClearBardTag( timerObj, "bardDespairCaster" );
		return;
	}
	const damage = 6 + Math.floor( pBard.level / 6 );
	timerObj.Damage( damage, 5, pBard, true );
	if( ValidateObject( timerObj ) && !timerObj.dead )
	{
		timerObj.stamina = Math.max( 0, timerObj.stamina - 4 );
		timerObj.mana = Math.max( 0, timerObj.mana - 2 );
		timerObj.UpdateStats( 1 );
		timerObj.UpdateStats( 2 );
		timerObj.StaticEffect( 0x374A, 10, 12 );
	}
	remainingTicks--;
	if( ValidateObject( timerObj ) && !timerObj.dead && remainingTicks > 0 )
	{
		timerObj.SetTag( "bardDespairTicks", remainingTicks );
		timerObj.StartTimer( 2000, bardTimerDespair, bardScriptId );
	}
	else if( ValidateObject( timerObj ))
	{
		ClearBardTag( timerObj, "bardDespairTicks" );
		ClearBardTag( timerObj, "bardDespairCaster" );
	}
}
