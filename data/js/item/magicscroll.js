/// <reference path="../definitions.d.ts" />
// @ts-check
const levelSystemScriptId = 2509;

function GetMagicScrollSpellId( scrollId )
{
	if( scrollId == 0x1F2D )
		return 7; // Reactive Armor uses the first scroll graphic.
	if( scrollId >= 0x1F2E && scrollId <= 0x1F34 )
		return scrollId - 0x1F2D;
	if( scrollId >= 0x1F35 && scrollId <= 0x1F6C )
		return scrollId - 0x1F2D + 1;
	return 0;
}

function ConsumeMagicScroll( iUsed )
{
	if( iUsed.amount > 1 )
		iUsed.amount -= 1;
	else
		iUsed.Delete();
}

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed ) // Handling for using a Magic Scroll
{
	var pSocket = pUser.socket;
	if( pSocket == null )
	{
		return false;
	}

	if ( pUser.visible == 1 || pUser.visible == 2 )
	{
		pUser.visible = 0;
	}
	if( iUsed.movable == 3 )
	{
		// Key is locked down, make sure only owners, co-owners or friends can use it
		var iMulti = iUsed.multi;
		if( !ValidateObject( iMulti ) || ( !iMulti.IsOnOwnerList( pUser ) && !iMulti.IsOnFriendList( pUser )))
		{
			pSocket.SysMessage( GetDictionaryEntry( 1032, pSocket.language )); // That is not yours!
			return false;
		}
	}
	if( pSocket && iUsed && iUsed.isItem )
	{
		var usedID = iUsed.id;
		if( usedID > 0x1F2C && usedID  < 0x1F6D )
		{
			var spellId = GetMagicScrollSpellId( usedID );
			var learningResult = TriggerEvent( levelSystemScriptId, "TryLearnSpellScroll", pUser, spellId );
			if( learningResult === "LEARNED" )
			{
				ConsumeMagicScroll( iUsed );
				return false;
			}
			if( learningResult === "HANDLED" )
				return false;

			var success = false;
			pSocket.currentSpellType = 1; // spell from scroll
			success = pUser.CastSpell( spellId );

			if( success )
				ConsumeMagicScroll( iUsed );
		}
	}
	return false;
}
