import sys;sys.path.insert(0,sys.argv[1]);from synth import *
init(14.4);amb(60,420,[(0,.03),(7,.03),(7.2,.005),(12,.01),(14.4,0)]);putp(0,pad([38,45,50],4.4,v=.2));put(0,drum(46,2),.9)
for i in range(8):put(i*.6,drum(56,1) if i%2==0 else tom(100),.4)
put(3.3,crackle(1.3),.5);put(5.2,riser(.8),.6);put(6.0,saw(.35),.4);put(6.0,drum(40,2.2,.6),1.1);put(7.2,paper(),.3);put(7.8,stampfx(),.9);put(8.4,stampfx(),1);put(9.0,stampfx(),.6);put(9.7,whoosh(2,80,900),.4);putp(12,pad([50,57,62,66],2.2,v=.2));put(12,bell(m(74)),.3)
save('配乐.wav',mute=[(5.75,5.98)])
