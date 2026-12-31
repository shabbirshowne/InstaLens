// Conservative guidance, separate from the importer's fixed limits.
function modeGuide(ram,bytes,rows,history){
  const unit=1048576;
  const known=Number.isFinite(ram)&&ram>0;
  const [files,names]=!known?[32,100000]:ram<=2?[16,50000]:ram<=4?[32,100000]:ram<8?[64,250000]:[128,500000];
  const reasons=[];
  if(bytes>512*unit)reasons.push('Selection exceeds the 512 MiB browser limit.');
  else if(bytes>files*unit)reasons.push('Selected files exceed '+files+' MiB.');
  if(rows>1000000)reasons.push('Browser limit exceeded (1,000,000 names per list).');
  else if(rows>names)reasons.push('A list exceeds '+names.toLocaleString('en-US')+' names.');
  if(history>128*unit)reasons.push('Packed history exceeds 128 MiB.');
  const disk=reasons.length>0;
  const reason=disk?reasons.join(' '):bytes||rows?'Within the suggested range.':'Select JSON files to check their combined size.';
  return {disk,reason,guide:(known?'Suggested browser range':'RAM unknown · Conservative range')+' · Up to '+names.toLocaleString('en-US')+' names per list and '+files+' MiB combined. Use Disk Mode above either threshold.'};
}
