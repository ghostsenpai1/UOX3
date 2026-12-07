# UOX3 Level and Class System

The level system is optional. When enabled, it replaces normal skill gain with
level- and class-based skill values, replaces the OSI skill window with the
level progression gump, and prompts characters without a class to choose one.
Turning it off restores the normal UOX3 skill system; saved class and level data
is retained so it is available if the system is enabled again.

## Enabling the system

Set these values in `data/uox.ini`, then restart the server:

```ini
LEVELSYSTEMENABLED=1
LEVELCAP=50
LEVELBASEEXPERIENCE=1000
LEVELKILLXPPERLEVEL=20
LEVELSTATPOINTSPERLEVEL=3
LEVELSYSTEMCRAFTING=1
MAXPRIMARYPROFESSIONS=2
ALLOWALLPROFESSIONS=0
PROFESSIONGAINRATE=1.0
```

- `LEVELCAP` is the highest attainable level.
- `LEVELBASEEXPERIENCE` controls the curve. Advancing from level `L` costs
  `LEVELBASEEXPERIENCE * L`; total XP for a level is
  `LEVELBASEEXPERIENCE * (L - 1) * L / 2`.
- `LEVELKILLXPPERLEVEL` sets the base kill reward per NPC level. The default
  value of `20` makes an equal-level NPC worth `NPC level * 20` XP. Set it to
  `0` to disable automatic kill XP while retaining scripted XP awards.
- `LEVELSTATPOINTSPERLEVEL` grants progression points that players spend on
  permanent Strength, Dexterity, Intelligence, maximum Health, maximum
  Stamina, or maximum Mana in the progression gump.
- `LEVELSYSTEMCRAFTING` enables profession-owned crafting and gathering skills
  while the level system is enabled. The setting name is retained for
  compatibility with existing shard configurations.
- `MAXPRIMARYPROFESSIONS` controls how many primary professions a character may
  learn. Secondary professions do not consume these slots.
- `ALLOWALLPROFESSIONS` ignores the slot limit when set to `1`.
- `PROFESSIONGAINRATE` multiplies profession experience awards. `1.0` is the
  default rate, `0.5` is half speed, and `2.0` is double speed.

Shard balance values that belong specifically to level mode are kept in the
`[LEVEL SYSTEM]` section of `data/dfndata/race/classes.dfn`. This includes the
NPC fame-per-level fallback, profession XP and character-XP conversion,
non-combat XP percentages, gear slots, and gear-tier levels, drop chances, and
names. These values reload with the race definitions and need no C++ rebuild.

```dfn
[LEVEL SYSTEM]
{
NPCFAMEPERLEVEL=300
PROFESSIONXPORANGE=300
PROFESSIONXPYELLOW=200
PROFESSIONXPGREEN=100
PROFESSIONCHARACTERXPDIVISOR=10
EXPLORATIONXPPERCENT=2
OBJECTIVEXPPERCENT=5
ESCORTWAYPOINTXPPERCENT=3
QUESTXPCOLLECT=15
QUESTXPSTANDARD=20
QUESTXPESCORT=25
QUESTXPMULTI=30
DEATHPENALTY=NONE,0,0
SPELLPROGRESSION=1,1,1,1,16
GEARSLOTS=WEAPON,CHEST,HEAD
GEARTIERCOUNT=6
GEARTIER1=5,2,Recruit
}
```

A `GEARTIER#` value is `required level,drop chance percent,display name`.
Number the tier entries from 1 through `GEARTIERCOUNT`.

All class, profession, crafting, and gathering overrides require
`LEVELSYSTEMENABLED=1`. With it set to `0`, `GetSkill` reads the original UO
skills, normal use-based skill gain runs, gathering never requires a profession,
and profession XP hooks become no-ops. This preserves the traditional UO rules
without requiring alternate gathering scripts.

## Script-owned progression policy

The core now provides lifecycle events and a cached effective-skill provider;
it does not need a level-system branch in every skill, trainer, escort, or
reward path. The supplied `level_system.js` owns the class skill curve, XP
curve, point awards, profession checks, trainer policy, and kill distribution.
`level_noncombat_xp.js` owns the escort XP award. A shard can replace those
rules by editing JS instead of rebuilding UOX3.

The main policy events are:

- `onExperienceRequired(player, targetLevel, currentAmount)` replaces the total
  XP threshold for a target level.
- `onLevelStatPoints(player, oldLevel, newLevel, currentPoints)` replaces the
  number of progression points awarded across the level change.
- `onProfessionExperience(...)` replaces a successful profession XP award;
  `onProfessionChange(...)` reports all profession state changes.
- `onSkillCheckAttempt(...)`, `onSkillAdvanceAttempt(...)`, and
  `onSkillTrainAttempt(...)` can veto skill checks, use-based advancement, and
  NPC training respectively.
- `onLevelClassChange(...)` and `onLevelChange(...)` notify scripts after class
  or level state changes, including GM setters and progression resets.
- `onEscortComplete(player, escortNpc)` reports completion of a legacy
  message-board escort. The supplied non-combat XP script grants the configured
  `QUESTXPESCORT` percentage.
- `onKillExperience(...)` can either return a total award for the native
  fallback split or distribute rewards itself and return zero. The supplied
  level script performs all eligibility, difficulty, group-bonus, and sharing
  policy in JS.

`Character.SetSkillOverride(skillId, value)` installs one non-persistent,
cached effective skill value. `GetSkill()` and `GetBaseSkill()` use that cache
without calling JS in the hot path. `Character.ClearSkillOverrides()` restores
the stored classic skill values. `level_system.js` rebuilds the complete cache
on login and after class, level, or profession changes. Use
`Character.SetBaseSkillValue()` only when a script intentionally needs to
change the stored classic value; new level-mode characters use it to clear the
client's selected starting skills. `GetSkillCount()` and `GetSkillName()` let
scripts enumerate the engine's skill table without hard-coded counts.

## Defining classes

Classes are loaded from `data/dfndata/race/classes.dfn` by the race-definition
loader. Class IDs must begin at 1 and remain contiguous because the numeric ID
is saved on each character. Do not reorder existing classes on a live shard;
append new classes with the next ID instead.

The supplied file defines Warrior, Mage, Rogue, Ranger, Druid, Cleric, and Bard. A class definition
uses this format:

```dfn
[CLASS 8]
{
KEY=PALADIN
NAME=Paladin
DESCRIPTION=Armored holy warrior with healing and chivalry.
HEALTHPERLEVEL=2
MANAPERLEVEL=1
STAMINAPERLEVEL=0
CANTAME=0
PRIMARYSKILLS=SWORDSMANSHIP,TACTICS,CHIVALRY
CORESKILLS=ANATOMY,HEALING,PARRYING,MAGICRESISTANCE
SUPPORTSKILLS=MEDITATION,FOCUS,ARMSLORE
PRIMARYSTART=300
PRIMARYCAP=100
CORESTART=200
CORECAP=85
SUPPORTSTART=100
SUPPORTCAP=60
OTHERSTART=0
OTHERCAP=25
ABILITY=8001
}
```

`KEY` is the stable, case-insensitive identifier used by scripts and item
class masks. `GetLevelClassId("PALADIN")` resolves its current numeric ID.
Numeric IDs are still persisted on existing characters, so live shards should
append classes or migrate saved characters before reordering the sections.

Skill names must match the names loaded by the UOX3 skill definitions.
`*START` values use UOX3 tenths, so `300` is 30.0 skill. `*CAP` values are a
percentage of `SKILLCAPSINGLE`. Between level 1 and `LEVELCAP`, each virtual
skill value grows linearly from its tier's start to its tier's cap. Skills not
listed in Primary, Core, or Support use the Other tier.

Class, class-ability, and profession loaders retain every DFN property, not
only the built-in fields above. Scripts can read shard-specific fields with
`GetLevelClassProperty`, `GetLevelClassAbilityProperty`, and
`GetLevelProfessionProperty`. This allows future class mechanics to add data
such as threat multipliers, resource types, talent groups, or specialization
keys without adding a new C++ DFN tag. Property names are case-insensitive;
unknown or missing properties return `null`.

`HEALTHPERLEVEL`, `MANAPERLEVEL`, and `STAMINAPERLEVEL` add to the matching
maximum resource for every level gained after level 1.

## Attributes and maximum resources

Progression points can raise either a permanent base attribute or a maximum
resource. Strength, Dexterity, and Intelligence share the shard's normal
`STATCAP`. The progression gump displays their permanent base values so a
temporary spell, item bonus, or penalty cannot corrupt point allocation.

Health, Stamina, and Mana allocations each add one directly to that maximum
resource and do not consume normal stat-cap space. These allocations are saved
as native character state and are applied only while
`LEVELSYSTEMENABLED=1`; classic skill mode ignores them without deleting them.

`CANTAME=1` marks a class as an animal-taming class. The supplied Ranger has
this flag and uses Animal Taming and Animal Lore as primary skills. While level
mode is active, classes without this flag cannot tame creatures.

## Animal taming and mounts

Tameable NPC definitions use `TAMELEVEL` to set the character level at which a
taming class can attempt that creature:

```dfn
[horse]
{
TOTAME=291
TAMELEVEL=2
}
```

In level mode, `TAMELEVEL` controls creature access and the Ranger's virtual
Animal Taming value controls success chance. If the tag is omitted, the NPC's
combat level is used. Existing follower limits, ownership, line-of-sight,
subduing, control slots, and creature-specific restrictions still apply. NPCs
using the existing impossible `TOTAME=2000` convention remain untameable.

Mounting is deliberately class-neutral. Any class may ride a tamed mount it
owns or is allowed to use. Existing ownership and special race/gender mount
rules remain in force. With `LEVELSYSTEMENABLED=0`, `CANTAME` and `TAMELEVEL`
are ignored and the original UO taming difficulty and mounting behavior apply.

Pet control is exposed through normal object script triggers rather than a
fixed level-system script ID. The core first calculates its classic result,
then calls `onPetControlChance(controller, pet, commandType, currentChance)` on
the controller and pet scripts. A numeric return replaces the current chance;
`null` or no handler leaves it unchanged. `pet.CalculateControlChance()` uses
the same path, so custom scripts and live commands cannot disagree.

After a command succeeds or fails,
`onPetCommandResult(controller, pet, commandType, succeeded,
currentLoyaltyChange)` may replace the pending loyalty change. Transfers call
`onPetTransferAttempt(oldOwner, newOwner, pet, isMount)` on scripts attached to
the old owner, new owner, and pet; any explicit `false` vetoes the transfer.
Duplicate script IDs are run only once per event.

The supplied level script uses these events to give Rangers a control bonus
based on Ranger level and pet-level difference, and to reduce failed-command
loyalty loss at levels 20 and 40. In level mode any class may receive a mount,
but non-mount pets may be transferred only to a Ranger whose level is at least
the pet's level. With level mode disabled the handlers return no result, so the
classic calculations and transfer rules remain unchanged.

## Class abilities

Each `ABILITY` value in a class references a `[CLASS ABILITY #]` section. The
numeric ability IDs do not need to be contiguous, but should be unique across
classes because they are also used as cooldown keys.

```dfn
[CLASS ABILITY 5001]
{
NAME=Lay on Hands
DESCRIPTION=Spend mana to recover 30 health.
LEVEL=10
ACTION=RESTOREHEALTH
VALUE=30
ICON=21008
MANACOST=20
STAMINACOST=0
COOLDOWN=60
}
```

Players open the ability list from the progression gump. Locked abilities show
their required level; usable abilities show a button and their resource costs.
Cooldown expiration is stored persistently on the character, so reconnecting
does not reset an active cooldown.
`ICON` is an optional gump-art ID used for the ability's button on the movable
ability bar. Abilities without an icon use the standard arrow button.

The progression gump's `Ability Bar` button, or the `abilitybar` player
command, opens a compact toolbar containing every unlocked active ability by
default.
The bar is movable, cannot be closed accidentally with right-click or Escape,
and shows the ability name, description, resource cost, and cooldown in its
tooltip. Bars containing more than eight abilities wrap onto additional rows.
Use `abilitybar off` or the progression-gump button to close it. The
choice is saved on the character, so an enabled bar reopens after login on any
computer. Clicking an icon uses the same level, resource, cooldown, spell, and
script checks as the full ability list.

Use the ability list's `Bar Setup` button or `abilitybar setup` to customize the
bar. Each unlocked active ability can be shown or hidden and moved left or
right. The selection and order are stored per character and per class using
ability IDs, so reordering ability sections in `classes.dfn` does not scramble
saved bars. `Reset Defaults` restores all currently unlocked active abilities
in DFN order. Until a player customizes a class bar, newly unlocked abilities
appear automatically.
The following actions are built in:

- `RESTOREHEALTH`, `RESTOREMANA`, and `RESTORESTAMINA` restore `VALUE` points.
- `SPELL` passes `VALUE` as a spell number through UOX3's normal player spell
  selection and casting system. Normal spell requirements still apply.
- `PASSIVE` displays an always-on ability with no Use button. Its effect should
  come from the class's normal stats or another attached script.
- `SCRIPT` calls the configured script and function for completely custom
  behavior.

A scripted ability uses these additional fields:

```dfn
[CLASS ABILITY 6002]
{
NAME=Divine Challenge
DESCRIPTION=Invoke custom Paladin behavior.
LEVEL=15
ACTION=SCRIPT
VALUE=50
SCRIPT=2515
FUNCTION=UseClassAbility
MANACOST=15
COOLDOWN=30
}
```

The function receives `(character, abilityId, value)` and must return `true`
when activation succeeds. Resource costs and cooldown are applied only after a
successful return. `MANACOST` and `STAMINACOST` are additional costs; for a
`SPELL`, the normal spell cost is still handled by the magic system.

A scripted ability that opens a target cursor may return the exact string
`DEFERRED`. After its target callback validates a real target, it must call
`TriggerEvent(2509, "CommitDeferredClassAbility", character, abilityId)` and
continue only when that call returns `true`. This delays resource costs and the
cooldown until targeting succeeds, so cancelling a cursor costs nothing.

### Warrior, Mage, Rogue, and Ranger kits

The four original classes each have eight abilities, ordered by unlock level.
Warrior gains Challenge, Shield Wall, Battle Hardened, Cleaving Strike, Last
Stand, and Avatar of War in addition to Second Wind and Rally. Mage adds Mana
Shield, Frost Nova, Arcane Attunement, Chain Arc, Time Ward, and Arcane Storm.
Rogue adds Smoke Bomb, Backstab, Evasion, Crippling Poison, Fan of Knives, and
Death Mark. Ranger adds Mark Quarry, Mend Companion, Hunter's Instinct, Snare,
Volley, and Call Alpha.

Their active mechanics and passive damage hooks are implemented by script
`2515`. The scripts resolve stable class keys at runtime instead of assuming
numeric class IDs. The global login script attaches that event script only in level mode;
every entry point also rechecks `LEVELSYSTEMENABLED` and the character's class.
Harmful targeted abilities reject friendly targets and safe regions. Temporary
wards, marks, damage pulses, and the Ranger's alpha companion expire
automatically and do not persist as permanent content.

### Druid nature magic

The supplied Druid uses the stable `DRUID` class key and scripted abilities 5001 through
5016. Its progression begins with a Firefly familiar and grows through animal
lures, rune travel, earth shields, ally buffs, temporary beast summons, area
healing, roots, stone circles, gateways, invisibility, a Treefellow summon,
insect damage, resurrection soil, a healing grove, and Volcanic Eruption.

Druids deliberately do not use `CANTAME`; the Ranger remains the dedicated
level-mode taming class. A Druid may have one Firefly familiar, one Pack of
Beasts, and one Treefellow summon active at a time, subject to the shard's
normal combined control-slot or follower limit. Fireflies last 2 minutes, Pack
beasts last 90 seconds, and Treefellows last 3 minutes. They do not persist
through saves and carry no loot or carving resources. Nature travel uses the
existing UOX3 Recall and Gate paths, so normal rune and travel restrictions
still apply. All Druid callbacks and persistent field timers recheck
`LEVELSYSTEMENABLED`, leaving classic skill-mode shards unchanged.

### Cleric divine prayers

The supplied Cleric uses the stable `CLERIC` class key and scripted abilities 6001 through
6012. The class progresses through Touch of Life, Purge, Divine Focus, Sacred
Boon, Dampen Spirit, Hammer of Faith, Trial by Fire, Sacrifice, Banish Evil,
Restoration, Smite, and Angelic Faith. These abilities translate the behavior
of the supplied RunUO Cleric spell package into UOX3's class ability system;
the external C# spell engine and its spellbook are not required.

Divine Focus increases Cleric healing, damage, drains, and selected durations
by 50% for up to 30 seconds, but consumes 3 mana every 2 seconds. Banish Evil
only targets unowned undead and daemon races; creatures at least five levels
below the Cleric are destroyed, while stronger targets take heavy holy damage.
Hammer of Faith is temporary, cannot be saved, and may only be equipped by the
Cleric who invoked it. Restoration works on a nearby fallen party member.
Sacrifice and Trial by Fire use damage-event hooks that become inert whenever
the level system is disabled or the character is no longer a Cleric.

### Bard mastery songs

The supplied Bard uses the stable `BARD` class key and scripted abilities 7001 through 7006:
Inspire, Invigorate, Resilience, Perseverance, Tribulation, and Despair. Its
primary class skills are Musicianship, Peacemaking, Provocation, and
`ENTICEMENT`, UOX3's legacy name for the Discordance-equivalent skill. Every
mastery song requires the Bard's most recently played instrument to remain in
the backpack or within three tiles.

The six ability icons use gump art `0x945` through `0x94A`, matching the bard
mastery definitions in ClassicUO's
[`SpellsMastery.cs`](https://github.com/ClassicUO/ClassicUO/blob/main/src/ClassicUO.Client/Game/Data/SpellsMastery.cs).
Inspire and Invigorate affect nearby party members and their followers.
Resilience cleanses one ally, while Perseverance grants a limited number of
35% chances to negate incoming attacks. Tribulation adds 25% to damage received
by one hostile target for 30 seconds. Despair deals eight timed damage pulses
and drains stamina and mana. Harmful songs cannot begin in safe regions, and
all persistent song hooks become inert when the level system is disabled.

## Crafting and gathering professions

The profession layer preserves UOX3's existing crafting and gathering systems.
Recipe
visibility, minimum requirements, success chance, resource consumption, item
rank, exceptional quality, repairs, and maker's marks continue to use the
normal recipe `SKILL` values. The difference is that a profession supplies the
virtual value for its owned skill instead of normal OSI skill gain.
Turning off `LEVELSYSTEMCRAFTING` returns those skills to the class-derived
level values. Turning off the complete level system restores the original UO
skills. Neither setting deletes saved profession progress.

Professions are loaded from `data/dfndata/race/professions.dfn`. IDs must begin
at 1 and remain contiguous. Do not reorder them on a live shard because their
numeric IDs are saved on characters.

```dfn
[PROFESSION 13]
{
NAME=Poisoncraft
DESCRIPTION=Prepare specialized toxins for custom shard recipes.
TYPE=CRAFTING
PRIMARY=1
SKILL=POISONING
STARTVALUE=0
MAXVALUE=1000
EXPERIENCEPERPOINT=100
}
```

Each profession must own a unique UOX3 skill. `STARTVALUE` and `MAXVALUE` use
tenths, so `1000` displays as 100.0. `EXPERIENCEPERPOINT` is the XP required to
gain 0.1 proficiency. `TYPE` is a display category such as `CRAFTING` or
`GATHERING`. `PRIMARY=1` consumes one primary-profession slot; `PRIMARY=0`
creates a secondary profession that may be learned even when primary slots are
full.

The supplied definitions cover Blacksmithing, Tailoring, Carpentry, Tinkering,
Bowcraft, Alchemy, Inscription, Cartography, Cooking, Mining, Lumberjacking,
and Fishing.
Tinkering and Inscription begin at 10.0 because their
lowest stock recipes require more than zero proficiency. Glassblowing continues
to use Alchemy, as it does in the existing crafting scripts. Mining and
Lumberjacking are primary gathering professions; Fishing is a secondary
profession and does not consume one of the two default primary slots.

A profession must be learned before any recipe using its skill can be crafted,
including recipes with a minimum skill of zero. Class-based supporting skills
remain active, so class and profession combinations still matter. For example,
a Warrior/Blacksmith receives the Warrior's Arms Lore proficiency when the
exceptional-item scripts calculate bonuses.

Successful crafts award progress based on the recipe's minimum/maximum skill
range. Recipes in the first, middle, and final thirds of the current difficulty
range award orange, yellow, and green progress respectively. A recipe awards no
progress once the character reaches its maximum skill requirement. This makes
players move through the existing recipe ladder instead of repeatedly crafting
a trivial item. Profession progress and selections are saved in the character
world data.

Successful Mining, Lumberjacking, and Fishing harvests use the same profession
progression. Empty nodes, failed skill checks, and failed item creation award no
XP. Shallow-water Fishing advances only to 75.0; deep-water Fishing is required
for later progression. All existing tools, resource depletion, ore selection,
special catches, yields, and regional resource regeneration remain in control
of the original gathering scripts.

## Class and level equipment rules

Class-wide item graphic restrictions use the same idea as race equipment
lists. Add references to a class and define the corresponding lists anywhere
in `classes.dfn`:

```dfn
[CLASS 2]
{
// Other Mage settings...
BANEQUIPLIST=10
}

[CLASS EQUIPLIST 10]
{
ITEMS=0x13B9,0x13BA
}
```

`BANEQUIPLIST` rejects the listed item graphic IDs. If a class has one or more
`ALLOWEQUIPLIST` entries, only graphic IDs in those allow lists may be equipped.
Allow lists take precedence over ban lists.

Individual item definitions use one positional property:

```dfn
LEVELSYSTEM=20,WARRIOR|CLERIC,3,CHEST
```

The four positions are required level, allowed class list, gear tier, and gear
slot. Separate multiple class names or IDs with `|`. `ALL` permits every class
and `NONE` prevents every class. The supplied slot names are `WEAPON`, `CHEST`,
and `HEAD`; numeric slot IDs are also accepted. These values are parsed into
native item properties exposed to scripts as `requiredLevel`, `levelClassMask`,
`gearTier`, and `gearSlot`.

These checks apply while the level system is enabled. GMs bypass them.

## Experience rewards and parties

Unowned, untamed NPCs award XP when killed. Pet and summon kills credit the
owning player. By default, reward XP is `NPC level * LEVELKILLXPPERLEVEL`.
Set both the NPC level and its base XP reward in one definition property:

```dfn
LEVELSYSTEM=12,250
```

The first position is the NPC level and the second is the base XP reward. Use
`-1` in either position to derive the normal value from fame or
`LEVELKILLXPPERLEVEL`. Use `0` for an NPC that should hide its level or award no
XP. PvP and owned NPCs do not award level XP.

The supplied level script controls the difficulty and party multipliers through
`onKillExperience`. Gray enemies award no XP, green enemies award 50%, yellow
enemies award 100%, orange enemies award 125%, and red enemies award 150%. For
a party, difficulty is measured against the highest-level eligible nearby
member to prevent power-leveling exploits. Other systems may replace that
formula in JS without changing combat code.

### NPC levels and difficulty colors

While the level system is enabled, combat NPCs display a separate level label
above their normal name, for example `[Level 30]`. Only that label is colored
relative to the viewing player's level; the NPC name keeps its notoriety hue:

- Gray: at least 5 levels below the player.
- Green: 2 to 4 levels below.
- Yellow: 1 level below through 2 levels above.
- Orange: 3 or 4 levels above.
- Red: at least 5 levels above.

NPC levels default to `ceil(max(0, fame) / NPCFAMEPERLEVEL)`, clamped from 1
through the configured player level cap. Define an exact level and XP together with:

```dfn
LEVELSYSTEM=35,1200
```

Use `LEVELSYSTEM=0,-1` for an NPC that should neither display a level nor award
automatic kill XP. A hidden-level NPC that should still award XP needs an explicit
second value, such as `LEVELSYSTEM=0,250`. The parsed level and reward are stored
in native NPC state and persist when the world is saved. `LEVEL=N`,
`CUSTOMINTTAG=npcLevel N`, and `CUSTOMINTTAG=levelXP N` remain temporary
migration aliases, but new definitions should use only `LEVELSYSTEM`.
Tamed creatures, summons, player vendors, guards, training dummies, and
invulnerable NPCs retain their normal names. With `LEVELSYSTEMENABLED=0`, NPC
levels and difficulty colors are entirely bypassed and normal notoriety hues
are used.

The bundled NPC definitions include explicit levels across the full 1-50
range. Ambient animals occupy levels 1-3, starter creatures levels 3-8,
dungeon enemies progress through the teens and twenties, dragons and major
daemons occupy the upper thirties and forties, and champion bosses are level
50. Civilian, vendor, and quest NPC definitions use level `0`. Expansion
variants carry matching levels so changing `NPCCORE` does not change a
creature's intended level.

`tools/apply_npc_levels.ps1` contains the curated tier table and validates the
complete NPC set. Run it without arguments for a dry run, or use `-Apply` to
reapply the table after adding NPC definitions. Existing NPCs need to be
respawned before newly added DFN tags are present on those instances.

Nearby, online party members in the same world and instance share the reward.
The supplied JS policy adds 10% group XP per additional eligible member, up to
a 50% bonus, before the core divides the result evenly. Only characters with a
selected class can accept XP.

### Level-aware magic loot

Unowned, untamed NPCs already using script `3300` (`item/magic_items.js`) use
their NPC level instead of fame to choose magic-item drop strength while the
level system is enabled. The configured level cap is divided into five equal
bands; with the default cap of 50 these are levels 1-10, 11-20, 21-30, 31-40,
and 41-50. Higher bands get more drop attempts and can create stronger magic
items. Existing NPC `LOOT`/`PACKITEM` tables are not changed or replaced.

With `LEVELSYSTEMENABLED=0`, script `3300` returns to its original fame-based
drop chances and tiers, so classic UO loot behavior is preserved.

### Class equipment and level loot

NPC kills can also award equipment built specifically for the level system.
The default data includes weapon, chest, and head pieces for Warrior, Mage, Rogue, Ranger,
Druid, Cleric, and Bard at levels 5, 10, 20, 30, 40, and 50: 126 items in all.
Each piece carries a level requirement and a single-class requirement, shown in
its tooltip and enforced by `level_system.js` through the generic
`onEquipAttempt(equipper, item)` event. Higher tiers add stronger
damage, hit, defense, resource, regeneration, and swing-speed bonuses suited to
the class.

The defeated NPC's level selects the highest available equipment tier. Default
drop chances are 2%, 3%, 4%, 6%, 10%, and 18%; the `[LEVEL SYSTEM]`
`GEARTIER#` entries control both levels and chances. A successful roll
uses the current tier 65% of the time, the previous tier 25% of the time, and
two tiers lower 10% of the time when those lower tiers exist. The class and
equipment slot are random, keeping trading useful instead of always producing
personal loot. Class names come from each class's `KEY`, and `GEARSLOTS`
controls which slot suffixes participate.

Definitions use the predictable section format
`levelgear_<class>_<slot>_<level>`, for example
`levelgear_ranger_weapon_20` or `levelgear_cleric_chest_50`. This also makes
individual pieces easy to add through GM item commands or reference from quest
rewards and hand-authored loot tables.

The global `onCorpseCreated(dead, corpse)` lifecycle event routes the loot roll
to the level-equipment script before normal `onDeath` handlers run, so monsters
with special death scripts are not skipped. Tamed and owned creatures never roll equipment.
With `LEVELSYSTEMENABLED=0`, no class equipment drops, equip requirements and
level-gear tooltip lines are bypassed, and existing classic loot behavior is
unchanged.

## Quest and non-combat experience

Level characters can advance without killing creatures. The supplied hooks
award character XP from these sources:

- Completing a JSON quest. The default reward is 15-30% of the XP needed for
  the character's current level, depending on quest type.
- Completing individual quest objectives. Each target item, target group,
  kill target, tame target, delivery, skill goal, race win, or escort waypoint
  pays once. Paid objective keys are saved in quest progress, so removing and
  recollecting an item cannot repeat the reward.
- Completing legacy message-board escort quests. Arrival pays 25% of the
  current level's XP requirement in addition to the existing gold reward.
- Entering a region for the first time on a facet. Exploration pays 2% of the
  current level's requirement and stores a permanent discovery tag using the
  facet and region ID, preventing repeat rewards.
- Successfully advancing a crafting or gathering profession. Character XP is
  one tenth of the actual profession XP earned. Recipes outside their useful
  difficulty range and mastered professions return zero progress and therefore
  cannot provide character XP.

Quest authors can override or disable the automatic rewards in a quest JSON
file:

```json
{
  "levelXPPercent": 25,
  "objectiveXPPercent": 5,
  "escortWaypointXPPercent": 3
}
```

`levelXP`, `objectiveXP`, and `escortWaypointXP` set fixed amounts instead.
Fixed amounts take precedence over percentages. Set either the applicable
fixed amount or percentage to `0` to disable that reward. If the fields are
omitted, level-scaled defaults are used.

Scripts can use `TriggerEvent(2516, "AwardNonCombatExperience", player,
amount, sourceType)` for other non-combat systems. The common entry point verifies that
level mode is enabled, the character has selected a class, and the character
has not reached the level cap before calling `AddExperience`.

`Character.AddExperience(amount, sourceType, source)` accepts an optional
`ExperienceSourceType` and source character. Before applying the award, scripts
attached to the player receive
`onExperienceGain(player, source, sourceType, currentAmount)`. Returning a
number replaces the award, returning `0` cancels it, and returning `null` or
nothing leaves it unchanged. After one or more levels are gained,
`onLevelChange(player, oldLevel, newLevel, sourceType, source)` notifies the
attached scripts. The supplied level script uses that notification to refresh
the ability bar; the core no longer looks up the ability-bar script directly.
The source values are Generic `0`, Kill `1`, Quest `2`, Objective `3`, Escort
`4`, Exploration `5`, Profession `6`, GM `7`, and Death `8`.

All of these hooks are inert with `LEVELSYSTEMENABLED=0`; classic quests,
escorts, crafting, gathering, and movement retain their original behavior.

## Level-gated spells

Spells can define the class skill school and level at which they unlock:

```dfn
[SPELL 18]
{
NAME=Fireball
SKILL=MAGERY
LEVEL=10
}
```

While the level system is enabled, a player can cast a spell with `LEVEL`
only when their selected class lists `SKILL` as a primary, core, or support
skill and their character level meets the requirement. A skill left in the
class's Other tier does not grant access to that spell school. GMs, NPCs, and
wands bypass these progression checks. Scrolls obey them.

Magery's learned-spell policy is configured in the `[LEVEL SYSTEM]` section
of `classes.dfn` with one compact setting:

```dfn
SPELLPROGRESSION=1,1,1,1,16
```

The five positions are:

1. Double-clicking a Magery scroll learns the spell instead of casting it.
2. A learned Magery spell can be cast without carrying a spellbook.
3. Saying an exact learned-spell mantra starts the normal spell cast.
4. Enable the movable learned-spell bar.
5. Maximum spells a character may select for that bar, from 1 through 64.

The supplied policy enables all four features and permits 16 selected spells.
Set the first four positions independently to `0` or `1`. With scroll learning
enabled but bookless casting disabled, the character must both learn the spell
and carry a spellbook containing it. Setting all four feature positions to `0`
restores classic scroll, spellbook, and casting entry points while level and
class restrictions remain active. `LEVELSYSTEMENABLED=0` bypasses the complete
policy and leaves classic UO behavior unchanged.

Learning succeeds only when the character's class permits Magery and the
spell's required level has been reached. Exactly one scroll is consumed on
success. A locked, wrong-class, or already learned scroll is not consumed.
Learned spell IDs are saved on the character independently of any spellbook.
Dropping a scroll into a book does not bypass the learned-spell or level check.

These rules are implemented in `level_system.js` through
`onSpellAccess(caster, spellId, spellType)`. The core calls attached scripts
before spell selection and again before casting; an explicit `false` vetoes the
spell. `SpellCastType` identifies spellbook (`0`), scroll (`1`), and wand (`2`)
casts. Removing or replacing the level script therefore changes spell policy
without another core change.

The original 64 Magery spells use this circle progression:

| Circle | Required level |
| ---: | ---: |
| 1 | 1 |
| 2 | 5 |
| 3 | 10 |
| 4 | 15 |
| 5 | 20 |
| 6 | 28 |
| 7 | 36 |
| 8 | 44 |

The additional client spell schools also carry class-skill and level metadata:

| School | Eligible supplied classes | Unlock range |
| --- | --- | ---: |
| Necromancy | Mage | 1-50 |
| Chivalry | Warrior, Cleric | 1-48 |
| Bushido | Warrior | 1-46 |
| Ninjitsu | Rogue | 1-50 |
| Spellweaving | Mage | 1-50 |
| Mysticism | Mage | 1-50 |

The progression gump shows a **Spell Progression** button for classes with at
least one eligible school. Its paged school view reports Magery spells as
learned, available to learn, or upcoming when scroll learning is active. With
the classic policy it reports spells as known, missing from the carried
spellbook, or upcoming. A learned Magery spell can be selected directly on
that page for the separate movable spell bar; the Show/Hide Bar control keeps
the player's selection available across logins. Script functions `GetSpellCount()` and
`GetSpellProperty(spellId, propertyName)` expose the cached DFN name, school,
level, circle, resource costs, skill range, and enabled state used by this UI.

The spell bar and spoken mantra both call the normal `CastSpell` path, so mana,
reagents, targeting, recovery, `LOSKILL`, `HISKILL`, and spell effects remain
owned by the existing magic system. The existing `onTalk` event recognizes
mantras on the speaking character's attached level script; no spell phrase or
level-script number is hard-coded in the core. Class abilities whose action is
`SPELL` use the same centralized access rule and therefore also require the
Magery spell to be learned when scroll learning is enabled.

Custom scripts may call `HasLearnedLevelSpell`, `LearnLevelSpell`,
`ForgetLevelSpell`, `TryLearnSpellScroll`, or `CastLearnedSpell` through script
2509. The supplied scroll and bar scripts use these same entry points, keeping
the persistent learned state and access validation centralized.

## Optional death experience penalties

Death has no level-system penalty by default. Configure the global policy in
the `[LEVEL SYSTEM]` section of `classes.dfn`:

```dfn
DEATHPENALTY=NONE,0,0
```

The positions are `mode,amount,allow level loss`. Supported modes are:

- `NONE` - do not remove XP.
- `XP_FIXED` - remove `amount` total XP.
- `XP_PERCENT` - remove `amount` percent of the character's total XP.
- `LEVEL_PERCENT` - remove `amount` percent of one current-level XP step.

The third position accepts `0`/`1`, `false`/`true`, `no`/`yes`, or `off`/`on`.
When level loss is disabled, XP removal stops at the current level's cumulative
threshold. When enabled, a player may fall to the level matching the remaining
total XP. Examples:

```dfn
DEATHPENALTY=XP_PERCENT,5,0
DEATHPENALTY=XP_FIXED,500,1
DEATHPENALTY=LEVEL_PERCENT,20,0
```

One class may override the global policy by defining the same property inside
its `[CLASS #]` section. Invalid modes or amounts behave as `NONE`. All policies
are ignored while `LEVELSYSTEMENABLED=0`.

When level loss is allowed, the supplied script records the highest level that
already paid progression points. Regaining lost levels therefore restores the
skill curve and ability access without awarding duplicate attribute points.
The marker is removed when that level is recovered, or when a GM deliberately
resets progression. A death level loss lowers class-derived skills, resource
bonuses, and ability access, but it does not destructively remove attribute or
maximum-resource points the player already spent.

## Player and GM commands

Players use `levelinfo` to open the progression gump, `abilities` to open their
class ability list directly, and `professions` to view or learn crafting
professions. Opening the normal skill window also opens the progression gump
while the level system is enabled.

GM-level commands are:

- `addxp <amount>` - target a player and grant XP.
- `setlevel <level>` - target a player and set progression to that level.
- `setclass <id|name|none>` - force a class change or clear the class.
- `resetlevel` - reset the target to level 1, zero XP, and zero unspent points.
- `resetlevel clearclass` - also clear the target's class and reopen selection.
- `setprofession <id|name> <0.0-100.0>` - learn a profession if needed and set
  the target's proficiency.
- `forgetprofession <id|name>` - remove one profession and all of its progress.
- `resetprofessions` - remove every profession and all profession progress.

Resetting progression intentionally does not subtract attributes or maximum
resources already purchased; this avoids destructive character migration.
Admin or respec scripts can call `ResetLevelStatAllocations(true)` first to
remove every tracked purchase and refund those points.

## Script integration

Characters expose `level`, `experience`, `experienceReward`,
`unspentStatPoints`, and the read-only `levelClass` property. The
`experienceReward` property returns an NPC's explicit reward or its calculated
default. Relevant methods are `AddExperience`, `RemoveExperience`,
`GetExperienceRequired`, `SpendLevelStatPoint`, `GetLevelStatAllocation`,
`ResetLevelStatAllocations`, `SetLevelClass`, `SetLevelProgress`, and
`ResetLevelProgress`.

`RemoveExperience(amount, allowLevelLoss, sourceType, source)` returns the XP
actually removed. Without level loss it clamps at the current level threshold;
with level loss it updates the saved level and fires `onLevelChange`.
`GetExperienceRequired(targetLevel)` returns the cumulative threshold after all
`onExperienceRequired` policy hooks, allowing scripts to calculate penalties
without duplicating the active XP curve.

`SpendLevelStatPoint(statId)` uses IDs `0` through `5` for Strength,
Dexterity, Intelligence, maximum Health, maximum Stamina, and maximum Mana,
respectively. A point is deducted only after the permanent change succeeds.
`GetLevelStatAllocation(statId)` reports how many points were purchased in one
of those six buckets. `ResetLevelStatAllocations(refundPoints)` removes all
tracked purchases and optionally returns the points to the character.

Scripts can enumerate definitions with `GetLevelClassCount()`, resolve a stable
key or name with `GetLevelClassId(identifier)`, and read them with
`GetLevelClassProperty(classId, propertyName)`. Supported property names
are `KEY`, `NAME`, `DESCRIPTION`, `PRIMARYSKILLS`, `CORESKILLS`, `SUPPORTSKILLS`,
`HEALTHPERLEVEL`, `MANAPERLEVEL`, `STAMINAPERLEVEL`, `PRIMARYCAP`, `CORECAP`,
`SUPPORTCAP`, and `OTHERCAP`.

`GetLevelSystemProperty(propertyName)` returns a raw value from the
`[LEVEL SYSTEM]` section or `null` when undefined, so custom level scripts can
share the shard's balance configuration without duplicating constants.

`CanLevelClassEquipItem(classId, itemId)` checks the class graphic allow/deny
lists loaded from `classes.dfn`. The supplied `onEquipAttempt` handler combines
that result with the item's native `requiredLevel` and `levelClassMask`
properties parsed from `LEVELSYSTEM`. Returning `false` from the handler causes
the normal core equip path to bounce the item.

Two guaranteed global lifecycle events remove the remaining level-script IDs
from C++: `onLoginComplete(socket, player)` runs after the normal login event
pipeline even when an attached script consumed `onLogin`, and
`onCorpseCreated(dead, corpse)` runs once after a corpse exists and before
normal `onDeath` handlers. The global script uses them to attach level-system
triggers, restore UI, and route level-equipment drops. Other shard systems may
reuse the same events.

Two viewer/combat policy events keep additional rules out of the core.
`onKillExperience(killer, killed, currentAmount, partySize,
highestPartyLevel)` replaces the total kill reward before party splitting.
`onNameDisplay(viewer, target, currentName, currentColour)` may return a name,
a hue, or an object containing `name`, `colour`, `label`, and/or `labelColour`
immediately before the completed single-click name is sent. A non-empty label
is sent as its own overhead line, which allows the level difficulty hue to apply
only to `[Level N]` while the character name keeps its normal notoriety hue.
The supplied level script implements difficulty XP, party bonuses, NPC level
labels, and difficulty hues with these events. No fixed level-script number is
looked up by the C++ paths.

Ability definitions are exposed through
`GetLevelClassAbilityCount(classId)` and
`GetLevelClassAbilityProperty(classId, abilityIndex, propertyName)`. Ability
indices are zero-based within the order referenced by the class. Supported
properties are `ID`, `NAME`, `DESCRIPTION`, `ACTION`, `VALUE`, `LEVEL`,
`MANACOST`, `STAMINACOST`, `COOLDOWN`, `SCRIPT`, and `FUNCTION`.

Profession definitions are exposed through `GetLevelProfessionCount()` and
`GetLevelProfessionProperty(professionId, propertyName)`. Supported properties
are `ID`, `NAME`, `DESCRIPTION`, `SKILL`, `SKILLID`, `STARTVALUE`, `MAXVALUE`,
`TYPE`/`CATEGORY`, `PRIMARY`/`COUNTSTOWARDLIMIT`, `EXPERIENCEPERPOINT`, and
`MAXEXPERIENCE`.

Character profession methods are `GetProfessionCount`, `GetProfessionId`,
`HasProfession`, `LearnProfession`, `ForgetProfession`, `ResetProfessions`,
`GetProfessionExperience`, `GetProfessionProficiency`, and
`SetProfessionProgress`. Gathering scripts can use
`CanUseProfessionSkill(skillId)` before starting an action and
`GainProfessionExperience(skillId, minimumSkill, maximumSkill)` after a
successful result. Profession slots use zero-based indices; profession
IDs begin at 1. Proficiency arguments and results use tenths.
