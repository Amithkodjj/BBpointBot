/*CMD
  command: transfer
  help: 
  need_reply: 
  auto_retry_time: 
  folder: Transfering
  answer: 
  keyboard: 
  aliases: 
  group: 
CMD*/

let name;
let another_tgid;

function getAnotherUserRes(from_id){
  if(!from_id){
    from_id = options.reply_to_message.from.id
  }
  another_tgid = from_id;
  return Libs.ResourcesLib.anotherUserRes("BBPoint", from_id);
}

function punishInfoText(value) {
  const punishments = {
    '-1': "<b>8-hour</b> read-only mode",
    '-3': "<b>24-hour</b> read-only mode",
    '-6': "<b>1-week</b> read-only mode",
    '-8': "<b>Permanent</b> restrictions"
  };

  // Найдем соответствующее наказание
  const currentPunishment = Object.keys(punishments)
    .reverse()
    .find(key => value <= key) || "";

  return "⚠️ Restrictions - possible punishments (read mode only):" +
    "\n- <b>8-hour</b> - <code>💎 -1 BBP.</code>" +
    "\n- <b>24-hour</b> - <code>💎 -3 BBP.</code>" +
    "\n- <b>1-week</b> - <code>💎 -5 BBP.</code>" +
    "\n- <b>Permanent</b> - <code>💎 -8 BBP.</code>" +
    (currentPunishment ? "\n\n<b>Your current punishment:</b> " + punishments[currentPunishment] : "\n\nYou have no current punishments.");
}


function successMessage(res, amount){
  let to_msg;
  if(options.reply_to_message){
    to_msg = options.reply_to_message.message_id;
  }
  let prefix = "";
  if(amount>0){ prefix = "+" }
  
  name = isAdmin() ? "admin" : Libs.commonLib.getLinkFor(user);
  let msg = prefix + amount + " 💎 from " + name + ".\nYou have: " + res.value() + "💎";

  msg+= "\n\n<blockquote expandable>" + punishInfoText(res.value()) + "</blockquote>"

  if(amount < -2){
    msg+= "\n\n🗑️ Message deleted with -3 BBP"
  }

  let transferred_to = options.reply_to_message.from;
  Api.sendMessage({
    text:msg,
    parse_mode: "HTML",
    reply_parameters: { message_id: to_msg }
  });

  // delete message on -3 or more
  if(amount < -2){
     Api.deleteMessage({ message_id: to_msg })
  }

  broadcastOperation(amount, user, transferred_to);
}

function getPunishTime(value) {
  const currentTime = Math.floor(Date.now() / 1000); // Current time in seconds

  const punishDurations = {
    '-1': 8 * 60 * 60, // 8 hours
    '-3': 24 * 60 * 60, // 24 hours
    '-6': 7 * 24 * 60 * 60 // 1 week
  };

  return currentTime + (punishDurations[String(value)] || 0); // Default to 0 for permanent restriction
}

function punishUser(value) {
  if (value > 0) { return }

  Api.restrictChatMember({
    user_id: another_tgid,
    permissions: {
      can_send_messages: false,
      can_send_media_messages: false,
      can_send_polls: false,
      can_send_other_messages: false,
      can_add_web_page_previews: false,
      can_change_info: false,
      can_invite_users: false,
      can_pin_messages: false
    },
    until_date: getPunishTime(value) // This sets the restriction period
  });
}

function canBeAngry(amount){
  if(isAdmin()){ return true }  // admin can be very angry
  if(canRemoveByAngryPoints(amount)) {return true}
  return amount >= 0
}

function transferByUser(res, anotherRes, amount){
  if(!res.have(amount)){
     Bot.sendMessage("Not enough 💎.\nYou have only: " +
        res.value() + "💎", {is_reply: true});
     return false;
  }

  return res.transferTo(anotherRes, amount);
}

function canRemoveByAngryPoints(removalPoints) {
  if (removalPoints > 0) {
    return false
  }
  var angryPointsMaxLimit = Libs.ResourcesLib.userRes("angryPointsMaxLimit")
  if(angryPointsMaxLimit.value == 0){return false}
  if (-removalPoints > angryPointsMaxLimit.value()) {
    // Master can remove points without exceeding the limit
    return false
  }

  var availableAngryPoints = Libs.ResourcesLib.userRes("availableAngryPoints")
  if (availableAngryPoints.value() + removalPoints < 0) {
    // value will be already negative
    return false
  }
  return true
}

function removeAngryPoints(removalPoints) {
  var availableAngryPoints = Libs.ResourcesLib.userRes("availableAngryPoints")
  availableAngryPoints.add(removalPoints) //removalPoints will be already negative
}

function transfer(res, anotherRes, amount){
  if(!canBeAngry(amount)){ return }

  if(isAdmin()){
    return anotherRes.add(amount);
  }
  if (canRemoveByAngryPoints(amount)){
    removeAngryPoints(amount)
    return anotherRes.add(amount)
  }
  return transferByUser(res, anotherRes, amount);
}

if(!options){ return }

let amount = options.message;
let anotherRes = getAnotherUserRes();

let res = Libs.ResourcesLib.userRes("BBPoint");
let result = transfer(res, anotherRes, amount);

if(result){
  successMessage(anotherRes, amount);
  punishUser(anotherRes.value())
}
