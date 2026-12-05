/// <reference path="../definitions.d.ts" />
// @ts-check

// Scripted divine prayers for the CLERIC class in dfndata/race/classes.dfn. These are
// level-system abilities inspired by the supplied RunUO Cleric spell package;
// the incompatible RunUO spell engine itself is deliberately not imported.
const clericScriptId = 2513;
const levelSystemScriptId = 2509;

const clericTimerDivineFocus = 100;
const clericTimerSacredBoon = 110;
const clericTimerDampenSpirit = 120;
const clericTimerTrialByFire = 130;
const clericTimerHammerExpire = 150;

function IsActiveCleric( pUser )
{
	return GetServerSetting( "LevelSystemEnabled" ) && ValidateObject( pUser ) && pUser.isChar &&
		!pUser.npc && !pUser.dead && pUser.levelClass == GetLevelClassId( "CLERIC" ) && pUser.socket != null;
}

function ClericPowerScale( pUser )
{
	const focusExpires = Number( pUser.GetTag( "clericDivineFocusExpires" ) || 0 );
	return focusExpires > GetCurrentClock() ? 1.5 : 1.0;
}

function CommitClericAbility( pUser, abilityId )
{
	return TriggerEvent( levelSystemScriptId, "CommitDeferredClassAbility", pUser, abilityId ) === true;
}

function GetClericCharacterTarget( pSocket, target, maximumRange )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 || !ValidateObject( target ) || !target.isChar )
		return null;
	const pUser = pSocket.currentChar;
	if( !IsActiveCleric( pUser ) || target.worldnumber != pUser.worldnumber || target.instanceID != pUser.instanceID ||
		!pUser.InRange( target, maximumRange ) || !pUser.CanSee( target ))
	{
		pSocket.SysMessage( "That target is too far away or cannot be seen." );
		return null;
	}
	return target;
}

function IsClericFriendlyTarget( pCaster, target )
{
	if( !ValidateObject( pCaster ) || !ValidateObject( target ) || !target.isChar )
		return false;
	let effectiveTarget = target;
	if( target.npc && ValidateObject( target.owner ))
		effectiveTarget = target.owner;
	if( effectiveTarget.serial == pCaster.serial )
		return true;

	const party = pCaster.party;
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

function IsValidClericAlly( pCaster, target, allowDead )
{
	if( !ValidateObject( target ) || !IsClericFriendlyTarget( pCaster, target ))
		return false;
	return allowDead ? target.dead : !target.dead;
}

function IsValidClericEnemy( pCaster, target )
{
	return ValidateObject( target ) && !target.dead && target.vulnerable &&
		!IsClericFriendlyTarget( pCaster, target );
}

/** Dispatch a class ability selected by the central level-system script. */
function UseClericAbility( pUser, abilityId, abilityValue )
{
	if( !IsActiveCleric( pUser ))
		return false;

	const pSocket = pUser.socket;
	switch( abilityId )
	{
		case 6001: // Touch of Life
			pSocket.CustomTarget( 0, "Whom do you wish to heal?", 2 );
			return "DEFERRED";
		case 6002: // Purge
			pSocket.CustomTarget( 1, "Whom do you wish to purge of poison and curses?", 2 );
			return "DEFERRED";
		case 6003: // Divine Focus
			return BeginDivineFocus( pUser );
		case 6004: // Sacred Boon
			pSocket.CustomTarget( 2, "Whom do you wish to surround with a healing aura?", 2 );
			return "DEFERRED";
		case 6005: // Dampen Spirit
			pSocket.CustomTarget( 3, "Whose spirit do you wish to weaken?", 1 );
			return "DEFERRED";
		case 6006: // Hammer of Faith
			return CreateHammerOfFaith( pUser );
		case 6007: // Trial by Fire
			return BeginTrialByFire( pUser );
		case 6008: // Sacrifice
			return ToggleSacrifice( pUser );
		case 6009: // Banish Evil
			pSocket.CustomTarget( 4, "Select the undead or demonic creature to banish.", 1 );
			return "DEFERRED";
		case 6010: // Restoration
			pSocket.CustomTarget( 5, "Select a fallen ally to restore.", 2 );
			return "DEFERRED";
		case 6011: // Smite
			pSocket.CustomTarget( 6, "Whom do you wish to smite?", 1 );
			return "DEFERRED";
		case 6012: // Angelic Faith
			return BeginAngelicFaith( pUser );
		default:
			pSocket.SysMessage( "That Cleric prayer is not defined." );
			return false;
	}
}

function BeginDivineFocus( pUser )
{
	if( Number( pUser.GetTag( "clericDivineFocusExpires" ) || 0 ) > GetCurrentClock() )
	{
		pUser.socket.SysMessage( "Divine Focus is already active." );
		return false;
	}
	pUser.SetTag( "clericDivineFocusExpires", ( GetCurrentClock() + 30000 ).toString() );
	pUser.AddScriptTrigger( clericScriptId );
	pUser.StartTimer( 2000, clericTimerDivineFocus, clericScriptId );
	pUser.StaticEffect( 0x375A, 10, 15 );
	pUser.SoundEffect( 0x01E3, true );
	return true;
}

function EndDivineFocus( pUser, message )
{
	if( !ValidateObject( pUser ))
		return;
	pUser.SetTag( "clericDivineFocusExpires", null );
	if( message && pUser.socket != null )
		pUser.socket.SysMessage( message );
}

function BeginTrialByFire( pUser )
{
	if( Number( pUser.GetTag( "clericTrialExpires" ) || 0 ) > GetCurrentClock() )
	{
		pUser.socket.SysMessage( "Trial by Fire is already active." );
		return false;
	}
	pUser.SetTag( "clericTrialExpires", ( GetCurrentClock() + 60000 ).toString() );
	pUser.AddScriptTrigger( clericScriptId );
	pUser.StartTimer( 60000, clericTimerTrialByFire, clericScriptId );
	pUser.StaticEffect( 0x3709, 10, 30 );
	pUser.SoundEffect( 0x0208, true );
	pUser.socket.SysMessage( "Holy fire surrounds you." );
	return true;
}

function ToggleSacrifice( pUser )
{
	const enabled = !pUser.GetTag( "clericSacrificeActive" );
	pUser.SetTag( "clericSacrificeActive", enabled ? 1 : null );
	pUser.AddScriptTrigger( clericScriptId );
	pUser.StaticEffect( enabled ? 0x376A : 0x3709, 10, 20 );
	pUser.SoundEffect( 0x0244, true );
	pUser.socket.SysMessage( enabled ?
		"You begin sacrificing your essence for nearby allies." :
		"You cease sacrificing your essence for nearby allies." );
	return true;
}

function CreateHammerOfFaith( pUser )
{
	const oldSerial = Number( pUser.GetTag( "clericHammerSerial" ) || 0 );
	const oldHammer = CalcItemFromSer( oldSerial );
	if( ValidateObject( oldHammer ))
	{
		pUser.socket.SysMessage( "You already possess a Hammer of Faith." );
		return false;
	}

	const hammer = CreateBlankItem( pUser.socket, pUser, 1, "Hammer of Faith", 0x1439, 0x0481, "ITEM", true );
	if( !ValidateObject( hammer ))
	{
		pUser.socket.SysMessage( "Your prayer fails to form the divine hammer." );
		return false;
	}
	hammer.layer = 2;
	hammer.lodamage = 17;
	hammer.hidamage = 20 + Math.floor( pUser.level / 10 );
	hammer.speed = 28;
	hammer.health = 255;
	hammer.maxhp = 255;
	hammer.weight = 10;
	hammer.isNewbie = true;
	hammer.decayable = false;
	hammer.shouldSave = false;
	hammer.SetTag( "clericHammerOwner", pUser.serial.toString() );
	hammer.AddScriptTrigger( clericScriptId );
	const duration = Math.floor( 180000 * ClericPowerScale( pUser ));
	hammer.StartTimer( duration, clericTimerHammerExpire, clericScriptId );
	pUser.SetTag( "clericHammerSerial", hammer.serial.toString() );
	pUser.StaticEffect( 0x376A, 10, 20 );
	pUser.SoundEffect( 0x0212, true );
	pUser.socket.SysMessage( "A temporary Hammer of Faith appears in your backpack." );
	return true;
}

function BeginAngelicFaith( pUser )
{
	if( pUser.GetTempEffect( 11 ))
	{
		pUser.socket.SysMessage( "A blessing is already strengthening you." );
		return false;
	}
	const duration = Math.floor( 120 * ClericPowerScale( pUser ));
	DoTempEffect( 0, null, pUser, 11, 20, duration, 0 );
	pUser.StaticEffect( 0x3728, 10, 13 );
	pUser.SoundEffect( 0x0165, true );
	pUser.socket.SysMessage( "Angelic faith fills you with divine strength." );
	return true;
}

/** Touch of Life. */
function onCallback0( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidClericAlly( pUser, targetChar, false ))
	{
		pSocket.SysMessage( "Touch of Life may only heal you, a party member, or a follower." );
		return;
	}
	if( targetChar.health >= targetChar.maxhp )
	{
		pSocket.SysMessage( "That target is already at full health." );
		return;
	}
	if( !CommitClericAbility( pUser, 6001 ))
		return;
	const healing = Math.floor(( 18 + pUser.level ) * ClericPowerScale( pUser ));
	targetChar.Heal( healing, pUser );
	targetChar.StaticEffect( 0x376A, 10, 20 );
	targetChar.SoundEffect( 0x0202, true );
}

/** Purge. */
function onCallback1( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidClericAlly( pUser, targetChar, false ))
	{
		pSocket.SysMessage( "Purge may only cleanse you, a party member, or a follower." );
		return;
	}
	if( !CommitClericAbility( pUser, 6002 ))
		return;
	targetChar.SetPoisoned( 0, 0 );
	targetChar.ReverseTempEffect( 1 );
	targetChar.ReverseTempEffect( 3 );
	targetChar.ReverseTempEffect( 4 );
	targetChar.ReverseTempEffect( 5 );
	targetChar.ReverseTempEffect( 12 );
	targetChar.StaticEffect( 0x3709, 10, 20 );
	targetChar.SoundEffect( 0x01F7, true );
}

/** Sacred Boon. */
function onCallback2( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidClericAlly( pUser, targetChar, false ))
	{
		pSocket.SysMessage( "Sacred Boon may only protect you, a party member, or a follower." );
		return;
	}
	if( Number( targetChar.GetTag( "clericBoonTicks" ) || 0 ) > 0 )
	{
		pSocket.SysMessage( "That target is already surrounded by a Sacred Boon." );
		return;
	}
	if( !CommitClericAbility( pUser, 6004 ))
		return;
	targetChar.SetTag( "clericBoonCaster", pUser.serial.toString() );
	targetChar.SetTag( "clericBoonTicks", 8 );
	targetChar.AddScriptTrigger( clericScriptId );
	targetChar.StartTimer( 4000, clericTimerSacredBoon, clericScriptId );
	targetChar.StaticEffect( 0x376A, 10, 20 );
	targetChar.SoundEffect( 0x0202, true );
}

/** Dampen Spirit. */
function onCallback3( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidClericEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Dampen Spirit requires a living hostile target." );
		return;
	}
	if( Number( targetChar.GetTag( "clericDampenTicks" ) || 0 ) > 0 )
	{
		pSocket.SysMessage( "That target's spirit is already dampened." );
		return;
	}
	if( !CommitClericAbility( pUser, 6005 ))
		return;
	targetChar.SetTag( "clericDampenCaster", pUser.serial.toString() );
	targetChar.SetTag( "clericDampenTicks", 10 );
	targetChar.AddScriptTrigger( clericScriptId );
	targetChar.StartTimer( 2500, clericTimerDampenSpirit, clericScriptId );
	targetChar.StaticEffect( 0x374A, 10, 15 );
	targetChar.SoundEffect( 0x01F8, true );
	pUser.InitiateCombat( targetChar );
}

/** Banish Evil. */
function onCallback4( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	const targetRace = targetChar.race;
	const evilRace = targetRace != null && ( targetRace.id == 10 || targetRace.id == 11 );
	if( !IsValidClericEnemy( pUser, targetChar ) || !targetChar.npc || ValidateObject( targetChar.owner ) || !evilRace )
	{
		pSocket.SysMessage( "Banish Evil only affects unowned undead or demonic creatures." );
		return;
	}
	if( !CommitClericAbility( pUser, 6009 ))
		return;
	let damage = Math.floor(( 40 + pUser.level * 2 ) * ClericPowerScale( pUser ));
	if( targetChar.level + 5 <= pUser.level )
		damage = Math.max( damage, targetChar.health );
	targetChar.StaticEffect( 0x3709, 10, 30 );
	targetChar.SoundEffect( 0x0208, true );
	targetChar.Damage( damage, 5, pUser, true );
}

/** Restoration. */
function onCallback5( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 2 );
	if( targetChar == null )
		return;
	if( targetChar.npc || targetChar.serial == pUser.serial || !IsValidClericAlly( pUser, targetChar, true ) || !targetChar.dead )
	{
		pSocket.SysMessage( "Restoration requires a nearby fallen party member." );
		return;
	}
	if( !CommitClericAbility( pUser, 6010 ))
		return;
	targetChar.Resurrect();
	targetChar.health = targetChar.maxhp;
	targetChar.stamina = targetChar.maxstamina;
	targetChar.mana = targetChar.maxmana;
	targetChar.UpdateStats( 0 );
	targetChar.UpdateStats( 1 );
	targetChar.UpdateStats( 2 );
	targetChar.StaticEffect( 0x376A, 10, 20 );
	targetChar.SoundEffect( 0x0214, true );
}

/** Smite. */
function onCallback6( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetClericCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( !IsValidClericEnemy( pUser, targetChar ))
	{
		pSocket.SysMessage( "Smite requires a living hostile target." );
		return;
	}
	if( !CommitClericAbility( pUser, 6011 ))
		return;
	const damage = Math.floor(( 35 + pUser.level ) * ClericPowerScale( pUser ));
	targetChar.BoltEffect();
	targetChar.Damage( damage, 5, pUser, true );
	pUser.InitiateCombat( targetChar );
}

/** Reactive effects carried on Clerics after Trial by Fire or Sacrifice. */
function onDamage( damaged, attacker, damageValue, damageType )
{
	if( !GetServerSetting( "LevelSystemEnabled" ) || !ValidateObject( damaged ) || damaged.levelClass != GetLevelClassId( "CLERIC" ))
		return true;

	if( damaged.GetTag( "clericSacrificeActive" ) && damageValue > 0 )
	{
		const party = damaged.party;
		if( party != null )
		{
			const healing = Math.max( 1, Math.floor( damageValue / 2 ));
			for( let memberIndex = 0; memberIndex < party.memberCount; ++memberIndex )
			{
				const member = party.GetMember( memberIndex );
				if( !ValidateObject( member ) || member.serial == damaged.serial || member.dead || member.poison > 0 ||
					member.worldnumber != damaged.worldnumber || member.instanceID != damaged.instanceID || !damaged.InRange( member, 12 ))
					continue;
				member.Heal( healing, damaged );
				member.StaticEffect( 0x376A, 10, 15 );
			}
		}
	}

	const trialExpires = Number( damaged.GetTag( "clericTrialExpires" ) || 0 );
	if( trialExpires > GetCurrentClock() && damageType == 1 && ValidateObject( attacker ) &&
		!attacker.dead && attacker.vulnerable && RandomNumber( 0, 1 ) == 1 )
	{
		const fireDamage = 6 + Math.floor( damaged.level / 3 );
		attacker.StaticEffect( 0x3709, 10, 20 );
		attacker.SoundEffect( 0x0208, true );
		attacker.Damage( fireDamage, 2, damaged, true );
	}
	return true;
}

function onEquipAttempt( pEquipper, iEquipped )
{
	if( !ValidateObject( iEquipped ) || !iEquipped.GetTag( "clericHammerOwner" ))
		return true;
	const ownerSerial = Number( iEquipped.GetTag( "clericHammerOwner" ) || 0 );
	if( pEquipper.serial != ownerSerial || !IsActiveCleric( pEquipper ))
	{
		if( pEquipper.socket != null )
			pEquipper.socket.SysMessage( "Only the Cleric who invoked this hammer may wield it." );
		return false;
	}
	return true;
}

function ClearClericTimedTag( targetChar, tagName )
{
	if( ValidateObject( targetChar ))
		targetChar.SetTag( tagName, null );
}

function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ))
		return;

	if( timerID == clericTimerHammerExpire && timerObj.isItem )
	{
		const owner = CalcCharFromSer( Number( timerObj.GetTag( "clericHammerOwner" ) || 0 ));
		if( ValidateObject( owner ))
		{
			owner.SetTag( "clericHammerSerial", null );
			if( owner.socket != null )
				owner.socket.SysMessage( "Your Hammer of Faith dissipates." );
		}
		timerObj.Delete();
		return;
	}
	if( !timerObj.isChar )
		return;

	if( timerID == clericTimerDivineFocus )
	{
		const expires = Number( timerObj.GetTag( "clericDivineFocusExpires" ) || 0 );
		if( !IsActiveCleric( timerObj ) || expires <= GetCurrentClock() || timerObj.mana < 3 )
		{
			EndDivineFocus( timerObj, "Your mind can no longer maintain Divine Focus." );
			return;
		}
		timerObj.mana -= 3;
		timerObj.UpdateStats( 1 );
		timerObj.StartTimer( 2000, clericTimerDivineFocus, clericScriptId );
		return;
	}

	if( timerID == clericTimerTrialByFire )
	{
		ClearClericTimedTag( timerObj, "clericTrialExpires" );
		if( timerObj.socket != null )
			timerObj.socket.SysMessage( "The holy fire around you fades." );
		return;
	}

	if( timerID == clericTimerSacredBoon )
	{
		let remainingTicks = Number( timerObj.GetTag( "clericBoonTicks" ) || 0 );
		const caster = CalcCharFromSer( Number( timerObj.GetTag( "clericBoonCaster" ) || 0 ));
		if( remainingTicks <= 0 || !IsActiveCleric( caster ) || timerObj.dead )
		{
			ClearClericTimedTag( timerObj, "clericBoonTicks" );
			ClearClericTimedTag( timerObj, "clericBoonCaster" );
			return;
		}
		const healing = Math.floor(( 8 + Math.floor( caster.level / 10 )) * ClericPowerScale( caster ));
		if( timerObj.health < timerObj.maxhp )
			timerObj.Heal( healing, caster );
		timerObj.StaticEffect( 0x376A, 10, 12 );
		remainingTicks--;
		if( remainingTicks > 0 )
		{
			timerObj.SetTag( "clericBoonTicks", remainingTicks );
			timerObj.StartTimer( 4000, clericTimerSacredBoon, clericScriptId );
		}
		else
		{
			ClearClericTimedTag( timerObj, "clericBoonTicks" );
			ClearClericTimedTag( timerObj, "clericBoonCaster" );
		}
		return;
	}

	if( timerID == clericTimerDampenSpirit )
	{
		let remainingTicks = Number( timerObj.GetTag( "clericDampenTicks" ) || 0 );
		const caster = CalcCharFromSer( Number( timerObj.GetTag( "clericDampenCaster" ) || 0 ));
		if( remainingTicks <= 0 || !IsActiveCleric( caster ) || timerObj.dead )
		{
			ClearClericTimedTag( timerObj, "clericDampenTicks" );
			ClearClericTimedTag( timerObj, "clericDampenCaster" );
			return;
		}
		const drain = Math.floor(( 3 + Math.floor( caster.level / 20 )) * ClericPowerScale( caster ));
		timerObj.stamina = Math.max( 0, timerObj.stamina - drain );
		timerObj.UpdateStats( 2 );
		remainingTicks--;
		if( remainingTicks > 0 )
		{
			timerObj.SetTag( "clericDampenTicks", remainingTicks );
			timerObj.StartTimer( 2500, clericTimerDampenSpirit, clericScriptId );
		}
		else
		{
			ClearClericTimedTag( timerObj, "clericDampenTicks" );
			ClearClericTimedTag( timerObj, "clericDampenCaster" );
		}
	}
}
