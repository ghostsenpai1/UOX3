/// <reference path="../definitions.d.ts" />
// @ts-check

// Scripted nature magic for class 5 in dfndata/race/classes.dfn. Every entry
// point checks the level-system toggle so this file cannot alter classic play.
const druidClassId = 5;
const druidScriptId = 2512;
const levelSystemScriptId = 2509;
const maxControlSlots = Number( GetServerSetting( "MaxControlSlots" ));
const maxFollowers = Number( GetServerSetting( "MaxFollowers" ));

const druidTimerSummonExpire = 100;
const druidTimerTemporaryItem = 101;
const druidTimerLureStone = 200;
const druidTimerRestorativeSoil = 201;
const druidTimerEnchantedGrove = 202;
const druidTimerSwarmRestore = 300;

function IsActiveDruid( pUser )
{
	return GetServerSetting( "LevelSystemEnabled" ) && ValidateObject( pUser ) && pUser.isChar &&
		!pUser.npc && !pUser.dead && pUser.levelClass == druidClassId && pUser.socket != null;
}

/** Dispatch a class ability selected by the central level-system script. */
function UseDruidAbility( pUser, abilityId, abilityValue )
{
	if( !IsActiveDruid( pUser ))
		return false;

	const pSocket = pUser.socket;
	switch( abilityId )
	{
		case 5001:
			return SummonUniqueDruidFollower( pUser, "druid_firefly", 120000, "firefly", "You already have a firefly familiar." );
		case 5002:
			pSocket.CustomTarget( 0, "Where do you wish to place the lure stone?" );
			return "DEFERRED";
		case 5003:
			pSocket.CustomTarget( 1, "Select the marked rune for Nature's Passage." );
			return "DEFERRED";
		case 5004:
			pSocket.CustomTarget( 2, "Where do you wish to raise the shield of earth?" );
			return "DEFERRED";
		case 5005:
			pSocket.CustomTarget( 3, "Whom do you wish to strengthen?", 2 );
			return "DEFERRED";
		case 5006:
			return SummonPackOfBeasts( pUser );
		case 5007:
			pSocket.CustomTarget( 4, "Where do you wish life-giving water to spring forth?", 2 );
			return "DEFERRED";
		case 5008:
			pSocket.CustomTarget( 5, "Whom do you wish to bind with grasping roots?", 1 );
			return "DEFERRED";
		case 5009:
			pSocket.CustomTarget( 6, "Where do you wish to raise the stone circle?" );
			return "DEFERRED";
		case 5010:
			pSocket.CustomTarget( 7, "Select the marked rune for the mushroom gateway." );
			return "DEFERRED";
		case 5011:
			pUser.SetInvisible( 2, ( 15000 + pUser.level * 500 ));
			pUser.StaticEffect( 0x376A, 9, 16 );
			pUser.SoundEffect( 0x01E3, true );
			return true;
		case 5012:
			return SummonUniqueDruidFollower( pUser, "druid_treefellow", 180000, "treefellow", "You already have a summoned treefellow." );
		case 5013:
			pSocket.CustomTarget( 8, "Whom do you wish to assail with a swarm of insects?", 1 );
			return "DEFERRED";
		case 5014:
			pSocket.CustomTarget( 9, "Where do you wish to bless the soil?", 2 );
			return "DEFERRED";
		case 5015:
			pSocket.CustomTarget( 10, "Where do you wish to grow the enchanted grove?", 2 );
			return "DEFERRED";
		case 5016:
			pSocket.CustomTarget( 11, "Where do you wish the earth to erupt?", 1 );
			return "DEFERRED";
		default:
			pSocket.SysMessage( "That Druid ability is not defined." );
			return false;
	}
}

function HasActiveDruidSummon( pUser, summonKind )
{
	const followers = pUser.GetFollowerList();
	for( let followerIndex = 0; followerIndex < followers.length; ++followerIndex )
	{
		const follower = followers[followerIndex];
		if( !ValidateObject( follower ) || !follower.GetTag( "druidSummon" ))
			continue;
		if( String( follower.GetTag( "druidSummonKind" ) || "" ) == summonKind )
			return true;
		// Recognize summons created before the per-kind limit was introduced.
		if(( summonKind == "firefly" && follower.sectionID == "druid_firefly" ) ||
			( summonKind == "treefellow" && follower.sectionID == "druid_treefellow" ) ||
			( summonKind == "pack" && follower.sectionID.indexOf( "druid_summoned_" ) == 0 ))
			return true;
	}
	return false;
}

function SummonUniqueDruidFollower( pUser, npcSection, duration, summonKind, duplicateMessage )
{
	if( HasActiveDruidSummon( pUser, summonKind ))
	{
		pUser.socket.SysMessage( duplicateMessage );
		return false;
	}
	return SummonDruidFollower( pUser, npcSection, duration, summonKind );
}

function CommitDruidAbility( pUser, abilityId )
{
	return TriggerEvent( levelSystemScriptId, "CommitDeferredClassAbility", pUser, abilityId ) === true;
}

function CanSummonDruidFollowers( pUser, controlSlots, followerCount )
{
	if( maxControlSlots > 0 && pUser.controlSlotsUsed + controlSlots > maxControlSlots )
	{
		pUser.socket.SysMessage( "That would exceed your maximum number of pet control slots." );
		return false;
	}
	if( maxControlSlots <= 0 && maxFollowers > 0 && pUser.followerCount + followerCount > maxFollowers )
	{
		pUser.socket.SysMessage( "You cannot control any more followers." );
		return false;
	}
	return true;
}

function SummonDruidFollower( pUser, npcSection, duration, summonKind, skipLimitCheck, captureList )
{
	let requiredSlots = npcSection == "druid_treefellow" ? 2 : 1;
	if( !skipLimitCheck && !CanSummonDruidFollowers( pUser, requiredSlots, 1 ))
		return false;

	const follower = SpawnNPC( npcSection, pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID, false );
	if( !ValidateObject( follower ))
	{
		pUser.socket.SysMessage( "Nature does not answer your call." );
		return false;
	}

	follower.owner = pUser;
	follower.wandertype = 0;
	follower.aitype = 0;
	follower.tamed = true;
	follower.loyalty = 100;
	follower.willhunger = false;
	follower.willthirst = false;
	follower.isDispellable = true;
	follower.shouldSave = false;
	follower.SetTag( "npcLevel", 0 );
	follower.SetTag( "druidSummon", 1 );
	follower.SetTag( "druidSummonKind", summonKind );
	follower.SetTag( "druidSummoner", pUser.serial.toString() );
	follower.SetTag( "druidSummonExpires", ( GetCurrentClock() + duration ).toString() );
	follower.AddScriptTrigger( druidScriptId );
	if( maxControlSlots > 0 )
		pUser.controlSlotsUsed += follower.controlSlots;
	pUser.AddFollower( follower );
	follower.Follow( pUser );
	follower.StartTimer( duration, druidTimerSummonExpire, druidScriptId );
	follower.StaticEffect( 0x3728, 10, 10 );
	follower.SoundEffect( 0x0215, true );
	if( captureList != null )
		captureList.push( follower );
	return true;
}

function SummonPackOfBeasts( pUser )
{
	if( HasActiveDruidSummon( pUser, "pack" ))
	{
		pUser.socket.SysMessage( "You already have a summoned pack of beasts." );
		return false;
	}
	const beastCount = pUser.level >= 40 ? 3 : 2;
	if( !CanSummonDruidFollowers( pUser, beastCount, beastCount ))
		return false;

	const beastSections = [
		"druid_summoned_bear",
		"druid_summoned_wolf",
		"druid_summoned_panther",
		"druid_summoned_eagle"
	];
	const summoned = [];
	for( let beastIndex = 0; beastIndex < beastCount; ++beastIndex )
	{
		const section = beastSections[RandomNumber( 0, beastSections.length - 1 )];
		SummonDruidFollower( pUser, section, 90000, "pack", true, summoned );
	}

	if( summoned.length == beastCount )
		return true;
	for( let summonIndex = 0; summonIndex < summoned.length; ++summonIndex )
	{
		if( ValidateObject( summoned[summonIndex] ))
			summoned[summonIndex].Delete();
	}
	pUser.socket.SysMessage( "Nature could not gather the full pack." );
	return false;
}

function CreateDruidItem( pUser, name, itemId, x, y, z, hidden )
{
	const item = CreateBlankItem( null, null, 1, name, itemId, 0, "ITEM", false );
	if( !ValidateObject( item ))
		return null;
	item.movable = 3;
	item.decayable = false;
	item.shouldSave = false;
	item.visible = hidden ? 3 : 0;
	item.SetLocation( x, y, z, pUser.worldnumber, pUser.instanceID );
	item.SetTag( "druidCaster", pUser.serial.toString() );
	item.AddScriptTrigger( druidScriptId );
	return item;
}

function GetDruidTargetPoint( pSocket, target, maximumRange )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 )
		return null;
	const pUser = pSocket.currentChar;
	if( !IsActiveDruid( pUser ))
		return null;

	let x;
	let y;
	let z;
	if( ValidateObject( target ))
	{
		if( target.worldnumber != pUser.worldnumber || target.instanceID != pUser.instanceID ||
			!pUser.InRange( target, maximumRange ) || !pUser.CanSee( target ))
		{
			pSocket.SysMessage( "That target is too far away or cannot be seen." );
			return null;
		}
		x = target.x;
		y = target.y;
		z = target.z;
	}
	else
	{
		x = pSocket.GetWord( 11 );
		y = pSocket.GetWord( 13 );
		z = pSocket.GetSByte( 16 );
		if( DistanceBetween( pUser.x, pUser.y, x, y ) > maximumRange || Math.abs( pUser.z - z ) > 30 ||
			!pUser.CanSee( x, y, z ))
		{
			pSocket.SysMessage( "That location is too far away or cannot be seen." );
			return null;
		}
	}
	return { x: x, y: y, z: z };
}

function GetDruidCharacterTarget( pSocket, target, maximumRange )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 || !ValidateObject( target ) || !target.isChar )
		return null;
	const pUser = pSocket.currentChar;
	if( !IsActiveDruid( pUser ) || target.worldnumber != pUser.worldnumber || target.instanceID != pUser.instanceID ||
		!pUser.InRange( target, maximumRange ) || !pUser.CanSee( target ))
	{
		pSocket.SysMessage( "That target is too far away or cannot be seen." );
		return null;
	}
	return target;
}

function IsDruidFriendlyTarget( pCaster, target )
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

function GetDruidCasterFromItem( item )
{
	if( !ValidateObject( item ) || !item.isItem )
		return null;
	const caster = CalcCharFromSer( Number( item.GetTag( "druidCaster" ) || 0 ));
	return ValidateObject( caster ) ? caster : null;
}

function CanPlaceDruidWall( pUser, x, y, z )
{
	return !DoesCharacterBlock( x, y, z, pUser.worldnumber, pUser.instanceID ) &&
		!DoesDynamicBlock( x, y, z, pUser.worldnumber, pUser.instanceID, false, false, false, true ) &&
		!DoesStaticBlock( x, y, z, pUser.worldnumber, false );
}

function CreateDruidWallSegment( pUser, x, y, z, duration )
{
	if( !CanPlaceDruidWall( pUser, x, y, z ))
		return false;
	const wall = CreateDruidItem( pUser, "a wall of living earth", 0x0080, x, y, z, false );
	if( !ValidateObject( wall ))
		return false;
	wall.isDispellable = true;
	wall.StartTimer( duration, druidTimerTemporaryItem, druidScriptId );
	return true;
}

/** Lure Stone. */
function onCallback0( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	if( !CommitDruidAbility( pUser, 5002 ))
		return;
	const stone = CreateDruidItem( pUser, "a druid lure stone", 0x1355, point.x, point.y, point.z, false );
	if( !ValidateObject( stone ))
		return;
	stone.SetTag( "druidTicks", 6 );
	stone.StartTimer( 100, druidTimerLureStone, druidScriptId );
	DoStaticEffect( point.x, point.y, point.z, 0x376A, 9, 16, false );
	stone.SoundEffect( 0x0214, true );
}

/** Nature's Passage. */
function onCallback1( pSocket, target )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 )
		return;
	const pUser = pSocket.currentChar;
	if( !IsActiveDruid( pUser ) || !ValidateObject( target ) || !target.isItem || !pUser.InRange( target, 12 ))
	{
		pSocket.SysMessage( "Nature's Passage requires a marked rune you can reach." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5003 ))
		return;
	pUser.Recall( target );
}

/** Shield of Earth. */
function onCallback2( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	const horizontal = Math.abs( point.x - pUser.x ) <= Math.abs( point.y - pUser.y );
	let available = 0;
	for( let testOffset = -1; testOffset <= 1; ++testOffset )
	{
		const testX = point.x + ( horizontal ? testOffset : 0 );
		const testY = point.y + ( horizontal ? 0 : testOffset );
		if( CanPlaceDruidWall( pUser, testX, testY, point.z ))
			available++;
	}
	if( available == 0 )
	{
		pSocket.SysMessage( "The earth cannot rise at that location." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5004 ))
		return;
	let placed = 0;
	for( let offset = -1; offset <= 1; ++offset )
	{
		const wallX = point.x + ( horizontal ? offset : 0 );
		const wallY = point.y + ( horizontal ? 0 : offset );
		if( CreateDruidWallSegment( pUser, wallX, wallY, point.z, 15000 ))
			placed++;
	}
	if( placed == 0 )
		pSocket.SysMessage( "The earth cannot rise at that location." );
	else
		pUser.SoundEffect( 0x0109, true );
}

/** Hollow Reed. */
function onCallback3( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetDruidCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( targetChar.dead || !IsDruidFriendlyTarget( pUser, targetChar ))
	{
		pSocket.SysMessage( "Hollow Reed may only strengthen a living ally, party member, or follower." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5005 ))
		return;
	const strength = 5 + Math.floor( pUser.level / 5 );
	DoTempEffect( 0, pUser, targetChar, 8, strength, 60, 0 );
	DoTempEffect( 0, pUser, targetChar, 6, strength, 60, 0 );
	targetChar.StaticEffect( 0x375A, 10, 15 );
	targetChar.SoundEffect( 0x01EA, true );
}

/** Spring of Life. */
function onCallback4( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	if( !CommitDruidAbility( pUser, 5007 ))
		return;
	const spring = CreateDruidItem( pUser, "spring of life", 0x0B41, point.x, point.y, point.z, true );
	if( !ValidateObject( spring ))
		return;
	spring.SetTag( "druidPower", 20 + pUser.level );
	DoStaticEffect( point.x, point.y, point.z, 0x376A, 9, 16, false );
	spring.SoundEffect( 0x0025, true );
	AreaCharacterFunction( "SpringOfLifeTarget", spring, 4 );
	spring.Delete();
}

/** Grasping Roots. */
function onCallback5( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetDruidCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( targetChar.dead || !targetChar.vulnerable || IsDruidFriendlyTarget( pUser, targetChar ))
	{
		pSocket.SysMessage( "The roots refuse that target." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5008 ))
		return;
	const duration = Math.min( 8, 3 + Math.floor( pUser.level / 10 ));
	DoTempEffect( 0, pUser, targetChar, 1, 0, duration, 0 );
	targetChar.StaticEffect( 0x376A, 9, 16 );
	targetChar.SoundEffect( 0x01A4, true );
	pUser.InitiateCombat( targetChar );
}

/** Stone Circle. */
function onCallback6( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	const offsets = [[-2,-1],[-2,0],[-2,1],[2,-1],[2,0],[2,1],[-1,-2],[0,-2],[1,-2],[-1,2],[0,2],[1,2]];
	let available = 0;
	for( let testIndex = 0; testIndex < offsets.length; ++testIndex )
	{
		if( CanPlaceDruidWall( pUser, point.x + offsets[testIndex][0], point.y + offsets[testIndex][1], point.z ))
			available++;
	}
	if( available == 0 )
	{
		pSocket.SysMessage( "The stones cannot rise at that location." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5009 ))
		return;
	let placed = 0;
	for( let offsetIndex = 0; offsetIndex < offsets.length; ++offsetIndex )
	{
		if( CreateDruidWallSegment( pUser, point.x + offsets[offsetIndex][0], point.y + offsets[offsetIndex][1], point.z, 20000 ))
			placed++;
	}
	if( placed == 0 )
		pSocket.SysMessage( "The stones cannot rise at that location." );
	else
		pUser.SoundEffect( 0x0109, true );
}

/** Mushroom Gateway. */
function onCallback7( pSocket, target )
{
	if( pSocket == null || pSocket.GetByte( 11 ) == 255 )
		return;
	const pUser = pSocket.currentChar;
	if( !IsActiveDruid( pUser ) || !ValidateObject( target ) || !target.isItem || !pUser.InRange( target, 12 ))
	{
		pSocket.SysMessage( "Mushroom Gateway requires a marked rune you can reach." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5010 ))
		return;
	pUser.Gate( target );
}

/** Swarm of Insects. */
function onCallback8( pSocket, target )
{
	const pUser = pSocket == null ? null : pSocket.currentChar;
	const targetChar = GetDruidCharacterTarget( pSocket, target, 12 );
	if( targetChar == null )
		return;
	if( targetChar.dead || !targetChar.vulnerable || IsDruidFriendlyTarget( pUser, targetChar ))
	{
		pSocket.SysMessage( "The swarm refuses that target." );
		return;
	}
	if( !CommitDruidAbility( pUser, 5013 ))
		return;
	const damage = 25 + Math.floor( pUser.level / 2 );
	const restoredHealth = Math.floor( damage / 2 );
	targetChar.Damage( damage, 7, pUser, true );
	targetChar.StaticEffect( 0x3728, 10, 10 );
	targetChar.SoundEffect( 0x01BD, true );
	targetChar.SetTag( "druidSwarmRestore", restoredHealth );
	targetChar.AddScriptTrigger( druidScriptId );
	targetChar.StartTimer( 20000, druidTimerSwarmRestore, druidScriptId );
}

/** Restorative Soil. */
function onCallback9( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	if( !CommitDruidAbility( pUser, 5014 ))
		return;
	const soil = CreateDruidItem( pUser, "restorative soil", 0x0913, point.x, point.y, point.z, false );
	if( !ValidateObject( soil ))
		return;
	soil.SetTag( "druidTicks", 5 );
	soil.StartTimer( 100, druidTimerRestorativeSoil, druidScriptId );
	DoStaticEffect( point.x, point.y, point.z, 0x376A, 9, 16, false );
	soil.SoundEffect( 0x01F2, true );
}

/** Enchanted Grove. */
function onCallback10( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	if( !CommitDruidAbility( pUser, 5015 ))
		return;
	const grove = CreateDruidItem( pUser, "an enchanted grove", 0x0CCA, point.x, point.y, point.z, false );
	if( !ValidateObject( grove ))
		return;
	grove.SetTag( "druidTicks", 8 );
	grove.SetTag( "druidPower", 5 + Math.floor( pUser.level / 10 ));
	grove.StartTimer( 100, druidTimerEnchantedGrove, druidScriptId );
	DoStaticEffect( point.x, point.y, point.z, 0x376A, 9, 16, false );
	grove.SoundEffect( 0x01E3, true );
}

/** Volcanic Eruption. */
function onCallback11( pSocket, target )
{
	const point = GetDruidTargetPoint( pSocket, target, 12 );
	if( point == null )
		return;
	const pUser = pSocket.currentChar;
	if( !CommitDruidAbility( pUser, 5016 ))
		return;
	const eruption = CreateDruidItem( pUser, "volcanic eruption", 0x1A19, point.x, point.y, point.z, true );
	if( !ValidateObject( eruption ))
		return;
	eruption.SetTag( "druidPower", 35 + pUser.level );
	DoStaticEffect( point.x, point.y, point.z, 0x36BD, 10, 20, true );
	eruption.SoundEffect( 0x0207, true );
	AreaCharacterFunction( "VolcanicEruptionTarget", eruption, 4 + Math.floor( pUser.level / 25 ));
	eruption.Delete();
}

function SpringOfLifeTarget( spring, targetChar )
{
	const pCaster = GetDruidCasterFromItem( spring );
	if( !ValidateObject( pCaster ) || !ValidateObject( targetChar ) || targetChar.dead ||
		targetChar.health >= targetChar.maxhp || !IsDruidFriendlyTarget( pCaster, targetChar ))
		return false;
	targetChar.Heal( Number( spring.GetTag( "druidPower" ) || 0 ), pCaster );
	targetChar.StaticEffect( 0x376A, 9, 16 );
	return true;
}

function LureStoneTarget( stone, targetChar )
{
	if( !ValidateObject( targetChar ) || !targetChar.npc || targetChar.dead || targetChar.tamed ||
		targetChar.skillToTame <= 0 || targetChar.skillToTame >= 0x7FFF )
		return false;
	targetChar.WalkTo( stone, 20 );
	return true;
}

function RestorativeSoilTarget( soil, targetChar )
{
	const pCaster = GetDruidCasterFromItem( soil );
	if( !ValidateObject( pCaster ) || !ValidateObject( targetChar ) || !IsDruidFriendlyTarget( pCaster, targetChar ))
		return false;
	if( targetChar.dead )
	{
		if( targetChar.npc )
			return false;
		targetChar.Resurrect();
		targetChar.StaticEffect( 0x376A, 10, 16 );
		targetChar.SoundEffect( 0x0214, true );
		return true;
	}
	if( targetChar.health < targetChar.maxhp )
	{
		targetChar.Heal( 5, pCaster );
		targetChar.StaticEffect( 0x376A, 9, 12 );
		return true;
	}
	return false;
}

function EnchantedGroveTarget( grove, targetChar )
{
	const pCaster = GetDruidCasterFromItem( grove );
	if( !ValidateObject( pCaster ) || !ValidateObject( targetChar ) || targetChar.dead ||
		targetChar.health >= targetChar.maxhp || !IsDruidFriendlyTarget( pCaster, targetChar ))
		return false;
	targetChar.Heal( Number( grove.GetTag( "druidPower" ) || 0 ), pCaster );
	targetChar.StaticEffect( 0x376A, 9, 12 );
	return true;
}

function VolcanicEruptionTarget( eruption, targetChar )
{
	const pCaster = GetDruidCasterFromItem( eruption );
	if( !ValidateObject( pCaster ) || !ValidateObject( targetChar ) || targetChar.dead ||
		!targetChar.vulnerable || IsDruidFriendlyTarget( pCaster, targetChar ))
		return false;
	targetChar.Damage( Number( eruption.GetTag( "druidPower" ) || 0 ), 5, pCaster, true );
	targetChar.StaticEffect( 0x36BD, 10, 14 );
	return true;
}

/** Timed summons, fields, and delayed Swarm recovery. */
function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ))
		return;

	if( timerID == druidTimerSummonExpire && timerObj.isChar )
	{
		if( timerObj.GetTag( "druidSummon" ))
		{
			timerObj.StaticEffect( 0x3728, 10, 10 );
			timerObj.Delete();
		}
		return;
	}

	if( timerID == druidTimerSwarmRestore && timerObj.isChar )
	{
		const restoredHealth = Number( timerObj.GetTag( "druidSwarmRestore" ) || 0 );
		timerObj.SetTag( "druidSwarmRestore", null );
		if( restoredHealth > 0 && !timerObj.dead )
			timerObj.Heal( restoredHealth );
		return;
	}

	if( !timerObj.isItem )
		return;
	if( timerID == druidTimerTemporaryItem )
	{
		timerObj.Delete();
		return;
	}
	if( !GetServerSetting( "LevelSystemEnabled" ))
	{
		timerObj.Delete();
		return;
	}

	const pCaster = GetDruidCasterFromItem( timerObj );
	if( !ValidateObject( pCaster ))
	{
		timerObj.Delete();
		return;
	}

	let remainingTicks = Number( timerObj.GetTag( "druidTicks" ) || 0 );
	if( timerID == druidTimerLureStone )
	{
		AreaCharacterFunction( "LureStoneTarget", timerObj, 12 );
		remainingTicks--;
		if( remainingTicks > 0 )
		{
			timerObj.SetTag( "druidTicks", remainingTicks );
			timerObj.StartTimer( 5000, druidTimerLureStone, druidScriptId );
		}
		else
			timerObj.Delete();
		return;
	}
	if( timerID == druidTimerRestorativeSoil )
	{
		AreaCharacterFunction( "RestorativeSoilTarget", timerObj, 3 );
		remainingTicks--;
		if( remainingTicks > 0 )
		{
			timerObj.SetTag( "druidTicks", remainingTicks );
			timerObj.StartTimer( 3000, druidTimerRestorativeSoil, druidScriptId );
		}
		else
			timerObj.Delete();
		return;
	}
	if( timerID == druidTimerEnchantedGrove )
	{
		AreaCharacterFunction( "EnchantedGroveTarget", timerObj, 4 );
		remainingTicks--;
		if( remainingTicks > 0 )
		{
			timerObj.SetTag( "druidTicks", remainingTicks );
			timerObj.StartTimer( 2000, druidTimerEnchantedGrove, druidScriptId );
		}
		else
			timerObj.Delete();
	}
}
