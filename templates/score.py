# 运行：python score.py <skill>/scripts    写法见 references/06_卡点.md
import sys;sys.path.insert(0,sys.argv[1]);from synth import *
init(4.8)
amb(60,420,[(0,.03),(4.8,0)])
put(0,drum(50,1.6),.8);put(3.0,drum(40,2,.6),1)
save('配乐.wav',mute=[(2.7,2.95)])
