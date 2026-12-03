// The room photograph and live canvas share one cover transform.
export function coverScene(width,height,imageWidth,imageHeight,focusX=.5){
 if(![width,height,imageWidth,imageHeight].every(n=>Number.isFinite(n)&&n>0))throw new RangeError('Room dimensions must be positive');
 if(!Number.isFinite(focusX)||focusX<0||focusX>1)throw new RangeError('Invalid focal point');
 const scale=Math.max(width/imageWidth,height/imageHeight);
 const w=imageWidth*scale,h=imageHeight*scale;
 return{width:w,height:h,left:(width-w)*focusX,top:(height-h)/2,scale};
}
