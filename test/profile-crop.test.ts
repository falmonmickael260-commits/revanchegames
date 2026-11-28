import test from "node:test";
import assert from "node:assert/strict";
import {cropGeometry} from "../src/lib/profile-crop";
test("portrait covers square with bounded vertical drag",()=>{const g=cropGeometry(800,1200,512,512,0,1,{x:5,y:-5});assert.equal(g.drawWidth,512);assert.equal(g.maxX,0);assert.equal(g.y,-g.maxY);assert.equal(g.drawHeight,768)});
test("rotation swaps coverage and preserves output aspect",()=>{for(const q of [0,1,2,3]){const g=cropGeometry(800,1200,1400,525,q,1,{x:99,y:-99});const w=q%2?g.drawHeight:g.drawWidth,h=q%2?g.drawWidth:g.drawHeight;assert.ok(w>=1400-1e-8&&h>=525-1e-8);assert.ok(Math.abs(g.x*1400)<=(w-1400)/2+1e-8);assert.ok(Math.abs(g.y*525)<=(h-525)/2+1e-8)}});
test("zoom permits movement in both axes without revealing background",()=>{const g=cropGeometry(512,512,512,512,0,2,{x:1,y:-1});assert.equal(g.x,.5);assert.equal(g.y,-.5)});
