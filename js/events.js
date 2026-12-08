/* 无尽的开船 — 事件链、抉择与低语 */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const U = G.U;

  const E = (G.Events = {
    defs: {},
    timer: 40,
    pending: [],
    seen: {},
    active: null,

    init: function () {
      this.timer = 42;
      this.pending = [];
      this.seen = {};
      this.active = null;
      this.build();
    },

    fx: {
      morale: function (g, n) {
        for (let i = 0; i < g.crew.length; i++) {
          if (g.crew[i].alive) g.crew[i].morale = U.clamp(g.crew[i].morale + n, 0, 100);
        }
      },
      dread: function (g, n) { g.dread = U.clamp(g.dread + n, 0, 100); },
      res: function (g, key, v) {
        if (v < 0) {
          if (key === 'food') G.Res.eat(g.res, -v);
          else G.Res.spend(g.res, key, -v);
        } else {
          G.Res.add(g.res, key, v, g);
        }
      },
      hurt: function (g, id, amount, rate, kind) {
        const sec = G.Ship.section(g.ship, id);
        if (!sec) return;
        sec.integrity = Math.max(0, sec.integrity - amount);
        g.ship.marks.push({ sec: id, type: kind === 'shot' ? 'shot' : 'hole' });
        if (sec.integrity <= 0 && sec.breaches.length < 2) {
          G.Ship.addBreach(g.ship, id, rate || 0.4, g);
        }
      },
      injure: function (g, type) {
        const alive = g.crew.filter(function (c) { return c.alive; });
        if (!alive.length) return '';
        const c = U.pick(alive);
        G.Crew.injure(c, g, type || '外伤');
        return c.name;
      },
      schedule: function (id, delay, data) {
        E.pending.push({ id: id, delay: delay, data: data || null });
      }
    },

    schedule: function (id, delay, data) {
      this.pending.push({ id: id, delay: delay, data: data || null });
    },

    update: function (dt, g) {
      if (g.modal) return;

      for (let i = this.pending.length - 1; i >= 0; i--) {
        this.pending[i].delay -= dt;
        if (this.pending[i].delay <= 0) {
          const p = this.pending[i];
          this.pending.splice(i, 1);
          this.trigger(p.id, g, p.data);
          return;
        }
      }

      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = U.rand(46, 84);
        this.random(g);
      }
    },

    random: function (g) {
      const now = g.time;
      const cand = [];
      let total = 0;
      for (const id in this.defs) {
        const d = this.defs[id];
        if (d.landmark) continue;
        const last = this.seen[id];
        if (last !== undefined && now - last < 260) continue;
        if (d.cond && !d.cond(g)) continue;
        const w = d.weight || 1;
        cand.push({ id: id, w: w });
        total += w;
      }
      if (!cand.length) return;
      let r = Math.random() * total;
      for (let i = 0; i < cand.length; i++) {
        r -= cand[i].w;
        if (r <= 0) { this.trigger(cand[i].id, g); return; }
      }
    },

    trigger: function (id, g, data) {
      const def = this.defs[id];
      if (!def) return;
      if (g.modal) {
        this.pending.push({ id: id, delay: 4, data: data });
        return;
      }
      this.seen[id] = g.time;
      this.active = { def: def, data: data || null };
      g.modal = true;
      g.paused = true;
      G.Audio.play(id === 'song' || id === 'lm_ghost' ? 'dread' : 'alarm', 0.6);
      G.UI.showEvent(def, g, data);
    },

    choose: function (i, g) {
      const cur = this.active;
      if (!cur) return;
      const ch = cur.def.choices[i];
      if (!ch) return;
      if (ch.req && !ch.req(g)) return;
      G.Audio.play('click');
      let out = '';
      try {
        out = ch.act ? ch.act(g, cur.data) : '';
      } catch (err) {
        out = '……';
        if (window.console) console.error(err);
      }
      const text = typeof out === 'string' ? out : (out && out.text) || '海面重新安静下来。';
      G.UI.showResult(text);
    },

    finish: function (g) {
      this.active = null;
      G.UI.closeEvent(g);
    },

    // ——— 事件定义 ———
    build: function () {
      const defs = this.defs;
      const fx = this.fx;

      defs.gull = {
        id: 'gull',
        title: '船首的海鸟',
        text: '一只灰翅海鸟落在船首的系缆桩上，歪着头看你。阿秀说这是好兆头，二狗已经摸出了弹弓。',
        weight: 1.1,
        cond: null,
        choices: [
          {
            label: '掰一点饼干喂它',
            hint: '食物 -1，士气 +4',
            act: function (g) {
              fx.res(g, 'food', -1);
              fx.morale(g, 4);
              return '海鸟啄走碎屑，在桅杆上蹲了一整个下午。有人笑出了声，甲板上难得轻松了一阵。';
            }
          },
          {
            label: '赶走，别脏了甲板',
            hint: '士气 -2',
            act: function (g) {
              fx.morale(g, -2);
              return '它扑棱着飞走，落在船尾的浪里。二狗把弹弓收回去，没人说话。';
            }
          }
        ]
      };

      defs.rigging = {
        id: 'rigging',
        title: '缆绳在响',
        text: '风从横里来，侧支索一下一下拍着桅杆，声音像有人在用指节敲门。阿四抬头看了一眼，又看看你。',
        weight: 1.0,
        cond: null,
        choices: [
          {
            label: '让阿四现在去紧缆',
            hint: '一名水手疲劳 +6，避免索具松脱',
            act: function (g) {
              const c = g.crew.find(function (x) { return x.alive && x.role === '水手长'; }) || g.crew.find(function (x) { return x.alive; });
              if (c) c.fatigue = U.clamp(c.fatigue + 6, 0, 100);
              fx.morale(g, 1);
              g.log('阿四爬上侧支索，把松掉的缆绳重新收紧。', 'info');
              return '阿四骂骂咧咧地爬上去，在风里紧了半个钟头。下来时手心磨破了，缆绳却不再响了。';
            }
          },
          {
            label: '天亮再说，先省点力气',
            hint: '舵机磨损 +3%',
            act: function (g) {
              g.ship.rudderWear = U.clamp(g.ship.rudderWear + 0.03, 0, 1);
              return '缆绳拍了一夜。第二天早上，舵轮的回中变得有点迟钝，像有什么东西被拽松了。';
            }
          }
        ]
      };

      defs.refugees = {
        id: 'refugees',
        title: '求救的舢板',
        text: '雾里传来孩子的声音。一艘舢板贴着浪尖漂来，六个人挤在一起，三个已经脱水。他们的船长举着一只破靴子当白旗。',
        weight: 1.4,
        cond: function (g) { return g.distance > 700; },
        choices: [
          {
            label: '收留他们',
            hint: '淡水 -12，食物 -10，士气 +7',
            act: function (g) {
              fx.res(g, 'water', -12);
              fx.res(g, 'food', -10);
              fx.morale(g, 7);
              fx.schedule('fever', 75, null);
              g.log('六名难民登船，货舱里多了咳嗽声。', 'info');
              return '六个人爬上甲板，其中两个已经站不稳。阿秀把最后一锅汤分了出去。有人在角落里低声念经。';
            }
          },
          {
            label: '吊下淡水和干粮',
            hint: '淡水 -6，食物 -6，士气 +2',
            act: function (g) {
              fx.res(g, 'water', -6);
              fx.res(g, 'food', -6);
              fx.morale(g, 2);
              return '你把两桶淡水吊下去，没有放梯子。舢板漂远时，那个孩子一直在挥手。';
            }
          },
          {
            label: '转舵离开',
            hint: '士气 -8，不安 +6',
            act: function (g) {
              fx.morale(g, -8);
              fx.dread(g, 6);
              return '你下令转舵。哭声在船尾跟了很久，直到被引擎声盖住。';
            }
          }
        ]
      };

      defs.fever = {
        id: 'fever',
        title: '难民中的高热',
        text: '昨夜收留的难民开始咳血。苏禾说是斑疹伤寒，船上没有隔离舱，只有几块帆布和一瓶来路不明的药。',
        weight: 0,
        cond: function () { return false; },
        choices: [
          {
            label: '隔在货舱，帆布封门',
            hint: '药品 -2，士气 -5',
            act: function (g) {
              fx.res(g, 'meds', -2);
              fx.morale(g, -5);
              fx.dread(g, 6);
              g.log('货舱被帆布封死，里面传来敲击声。', 'bad');
              return '你用帆布隔出货舱一角，把病人关了进去。夜里有人敲舱壁，敲了很久。';
            }
          },
          {
            label: '请苏禾全力救治',
            hint: '药品 -5，可能感染船员',
            act: function (g) {
              fx.res(g, 'meds', -5);
              if (Math.random() < 0.35) {
                const name = fx.injure(g, '斑疹伤寒');
                return '苏禾守了一夜，退了两个病人的烧 —— 但' + name + '开始发热。';
              }
              g.log('苏禾把三个病人从高烧里拉了回来。', 'good');
              fx.morale(g, 4);
              return '苏禾守了一夜，用烈酒擦身，三个人都退了烧。她靠在舱壁上睡了过去。';
            }
          },
          {
            label: '让他们坐舢板离开',
            hint: '士气 -12，不安 +8',
            act: function (g) {
              fx.morale(g, -12);
              fx.dread(g, 8);
              return '病得最重的那个被抬上舢板。海面很平，舢板却没有漂远。';
            }
          }
        ]
      };

      defs.pirates = {
        id: 'pirates',
        title: '黑帆',
        text: '三根桅杆从雨幕里长出来。一艘没有旗的纵帆船正在靠近，甲板上的人影比浪还密。他们不打灯。',
        weight: 2.2,
        cond: function (g) { return g.distance > 1400; },
        choices: [
          {
            label: '迎战，把炮推出去',
            hint: '船体受损，可得金属与药品',
            act: function (g) {
              fx.hurt(g, U.pick(['midP', 'midS', 'bow', 'aftP']), U.rand(12, 24), 0.5, 'shot');
              fx.res(g, 'metal', 8);
              fx.res(g, 'meds', 2);
              fx.morale(g, 8);
              G.Audio.play('cannon', 1);
              const name = Math.random() < 0.5 ? fx.injure(g, '弹片伤') : '';
              return '两轮炮击后，对方的桅杆断了。你从他们的船舱里拖出两箱零件。' + (name ? '但' + name + '挂了彩。' : '');
            }
          },
          {
            label: '全速脱离',
            hint: '锅炉过载，螺旋桨磨损',
            act: function (g) {
              g.ship.throttle = 1;
              g.ship.engineTemp += 14;
              g.ship.propWear = U.clamp(g.ship.propWear + 0.06, 0, 1);
              if (Math.random() < 0.4) fx.hurt(g, 'stern', U.rand(6, 14), 0.35);
              g.log('你把车钟推到最底，烟囱喷出黑烟。', 'info');
              return '你把车钟推到最底。船身抖得像要散架，黑帆在雨里慢慢变小。';
            }
          },
          {
            label: '升半旗，抛货求和',
            hint: '食物 -25，金属 -10，士气 -10',
            act: function (g) {
              fx.res(g, 'food', -25);
              fx.res(g, 'metal', -10);
              fx.morale(g, -10);
              return '几箱咸肉和零件落进海里。他们捞起箱子，调头走了，没有再看你一眼。';
            }
          }
        ]
      };

      defs.boiler = {
        id: 'boiler',
        title: '压力表顶到红线',
        text: '机舱里传出敲击声，像有人在铁皮里面敲门。压力表的针已经贴住红线，老陈满头是汗地看着你。',
        weight: 1.6,
        cond: function (g) { return g.ship.engineTemp > 103; },
        choices: [
          {
            label: '立刻泄压',
            hint: '航速下降，温度 -30',
            act: function (g) {
              g.ship.engineTemp -= 30;
              g.ship.throttle = Math.min(g.ship.throttle, 0.25);
              g.ship.speed *= 0.6;
              G.Audio.play('splash');
              return '白色的蒸汽从阀门喷出来，甲板上像下了一场短雨。船慢了下来，但压力表退了回去。';
            }
          },
          {
            label: '咬牙保持全速',
            hint: '有爆炸风险',
            act: function (g) {
              if (Math.random() < 0.42) {
                G.Ship.explode(g.ship, g);
                return '一声闷响。机舱的门被气浪推开，火苗从里面卷出来。';
              }
              g.log('压力表在红线边上抖了十分钟，最终撑住了。', 'info');
              return '压力表在红线边上抖了很久。老陈没有松手，锅炉也没有炸。';
            }
          },
          {
            label: '停炉检修',
            hint: '温度 -50，暂时失去动力',
            act: function (g) {
              g.ship.engineTemp -= 50;
              g.ship.throttle = 0;
              g.ship.speed *= 0.35;
              g.log('主机熄火。船在浪里慢慢停下来。', 'bad');
              return '你停了炉。船在浪里慢慢停下来，只剩下海水拍打船壳的声音。老陈钻进机舱，半小时后才出来。';
            }
          }
        ]
      };

      defs.song = {
        id: 'song',
        title: '雾里的歌',
        text: '歌声从左边来。不是一个人，像很多人在水下合唱，调子很长，没有词。罗盘针在抖。',
        weight: 1.4,
        cond: function (g) { return (g.ocean.isFog() || g.ocean.isNight()) && g.distance > 800; },
        choices: [
          {
            label: '让大家安静，听',
            hint: '不安 +15，定位误差扩大',
            act: function (g) {
              fx.dread(g, 15);
              g.nav.error += 140;
              fx.morale(g, 3);
              fx.schedule('phantom', 30, null);
              return '所有人都停下了手里的活。歌声里有一句像是你的名字，又不像。';
            }
          },
          {
            label: '塞住耳朵，敲钟',
            hint: '士气 -3',
            act: function (g) {
              fx.morale(g, -3);
              return '你让人敲响船钟。金属声把歌声压了下去，但雾里有什么东西跟着钟声动了一下。';
            }
          },
          {
            label: '循声而去',
            hint: '不安 +25，也许能捞到东西',
            act: function (g) {
              fx.dread(g, 25);
              g.ship.heading += 0.5;
              g.nav.error += 260;
              fx.res(g, 'meds', 2);
              fx.schedule('phantom', 20, null);
              return '你朝歌声转舵。雾里浮出一截桅杆，上面挂着一只还在滴水的药箱。';
            }
          }
        ]
      };

      defs.phantom = {
        id: 'phantom',
        title: '舷边的第二艘船',
        text: '一艘船贴着你的左舷航行，距离不到十米。它没有帆，甲板上站满了背对你的人。你看不清他们的脸。',
        weight: 0,
        cond: function () { return false; },
        choices: [
          {
            label: '跳上去看看',
            hint: '不安 +20，可得物资',
            act: function (g) {
              fx.dread(g, 20);
              fx.res(g, 'wood', 10);
              fx.res(g, 'meds', 2);
              fx.morale(g, -5);
              fx.injure(g, '无名高热');
              return '你踩上那艘船的甲板，木板是热的。货舱里堆着干燥的木料和药瓶。回来时，你的鞋底沾着别人的名字。';
            }
          },
          {
            label: '砍断缆绳，离开',
            hint: '不安 +8',
            act: function (g) {
              fx.dread(g, 8);
              return '你亲手砍断了那根不知何时系上的缆绳。两艘船分开时，对面传来一声很轻的叹息。';
            }
          }
        ]
      };

      defs.whales = {
        id: 'whales',
        title: '鲸群',
        text: '海面鼓起一个个巨大的背脊，像移动的小岛。鲸群围着船打转，喷出的水柱在阳光里散成雾。',
        weight: 1.5,
        cond: function (g) { return g.distance > 900; },
        choices: [
          {
            label: '放下小艇，捕一头',
            hint: '鲜食 +40，可能有人受伤',
            act: function (g) {
              fx.res(g, 'food', 40);
              fx.morale(g, 5);
              if (Math.random() < 0.35) {
                const name = fx.injure(g, '骨折');
                return '小艇拖回一头幼鲸。血把海水染成暗红。' + name + '在收缆时被拽断了肋骨。';
              }
              g.log('捕鲸成功，甲板上堆满鲜肉。', 'good');
              return '小艇拖回一头幼鲸。阿四的鱼叉一次没落空，晚上全船吃到了热肉。';
            }
          },
          {
            label: '停下来，看它们游过',
            hint: '士气 +12，不安 -5',
            act: function (g) {
              fx.morale(g, 12);
              fx.dread(g, -5);
              return '你下令停车。整船人趴在栏杆上，看那些巨大的影子从船底滑过去。没有人说话。';
            }
          },
          {
            label: '鸣笛驱赶',
            hint: '士气 -2',
            act: function (g) {
              fx.morale(g, -2);
              return '汽笛响了很久。鲸群散开，一头母鲸在远处回头看了一眼。';
            }
          }
        ]
      };

      defs.mutiny = {
        id: 'mutiny',
        title: '甲板上的低语',
        text: '你听见他们在说“回航”。没有人看你，但所有人都知道你在听。铁柱把锤子放在脚边，没有捡起来。',
        weight: 2.4,
        cond: function (g) { return G.Crew.avgMorale(g.crew) < 31; },
        choices: [
          {
            label: '加餐，许诺下一个港口',
            hint: '食物 -18，士气 +16',
            act: function (g) {
              fx.res(g, 'food', -18);
              fx.morale(g, 16);
              return '你打开最后一箱腌肉，说下一个补给站就在前面。有人笑了，铁柱把锤子捡了起来。';
            }
          },
          {
            label: '把带头的叫进船长室',
            hint: '士气 -8，可能有人离船',
            act: function (g) {
              fx.morale(g, -8);
              if (Math.random() < 0.45) {
                const alive = g.crew.filter(function (c) { return c.alive; });
                if (alive.length > 2) {
                  const c = U.pick(alive);
                  G.Crew.kill(c, g, '夜里乘小艇离开，再没回来');
                  return '谈话持续到后半夜。天亮时，' + c.name + '的小艇不见了。';
                }
              }
              return '你把带头的叫进船长室，桌上放着一把没上膛的枪。谈话结束后，甲板上安静了很多。';
            }
          },
          {
            label: '让阿秀讲个故事',
            hint: '士气 +9，疲劳 +6',
            act: function (g) {
              fx.morale(g, 9);
              for (let i = 0; i < g.crew.length; i++) if (g.crew[i].alive) g.crew[i].fatigue += 5;
              return '阿秀讲了一个关于会唱歌的鱼的故事。讲到一半有人笑出声，紧张像雾一样散了一点。';
            }
          }
        ]
      };

      defs.rats = {
        id: 'rats',
        title: '货舱里的响动',
        text: '半夜，货舱传来啃木头的声音。二狗举着灯下去，看见十几双眼睛在黑暗里反光。',
        weight: 0.9,
        cond: function (g) { return g.distance > 1600; },
        choices: [
          {
            label: '熏舱',
            hint: '药品 -2，木料 -2',
            act: function (g) {
              fx.res(g, 'meds', -2);
              fx.res(g, 'wood', -2);
              fx.hurt(g, 'midP', 4, 0);
              return '你点燃药粉，浓烟灌进货舱。咳嗽声持续了一夜，但啃木头的声音停了。';
            }
          },
          {
            label: '做几个夹子',
            hint: '木料 -3',
            act: function (g) {
              fx.res(g, 'wood', -3);
              return '铁柱用边角料做了六个夹子。第二天早上夹到四只，剩下的搬去了别处。';
            }
          },
          {
            label: '不管它',
            hint: '船体结构缓慢受损',
            act: function (g) {
              fx.hurt(g, U.pick(['midP', 'midS', 'aftP']), 12, 0.2);
              g.log('老鼠在舱壁里安了家，木板被啃出洞。', 'bad');
              return '你翻了个身继续睡。之后每晚都能听见它们，声音越来越近。';
            }
          }
        ]
      };

      defs.man_overboard = {
        id: 'man_overboard',
        title: '有人落水',
        text: '一个浪打过来，桅杆上的人不见了。海面上只有一只手，在两只浪之间出现又消失。',
        weight: 1.1,
        cond: function (g) { return g.distance > 1000; },
        choices: [
          {
            label: '停车，放救生圈',
            hint: '需要可靠的甲板手',
            act: function (g) {
              const bail = G.Crew.sumTask(g.crew, 'bail') + G.Crew.sumTask(g.crew, 'lookout');
              g.ship.speed *= 0.5;
              if (bail > 0.9 || Math.random() < 0.6) {
                fx.morale(g, 8);
                return '救生圈套住了他。全船人拉着绳子把他拖上来，他吐了半天海水，然后笑了。';
              }
              const name = fx.injure(g, '溺水后遗症');
              return '绳子太短，人捞上来了，但' + name + '的肺里进了水，一直在咳。';
            }
          },
          {
            label: '抛绳，让他自己抓',
            hint: '较省事，但风险更高',
            act: function (g) {
              if (Math.random() < 0.5) {
                fx.morale(g, 4);
                return '他抓住了绳子，自己爬上来了。手掌磨掉一层皮。';
              }
              fx.morale(g, -10);
              fx.dread(g, 6);
              return '绳子抛偏了。那只手最后沉下去的地方，海面平得像什么都没发生。';
            }
          },
          {
            label: '继续航行',
            hint: '士气 -14',
            act: function (g) {
              fx.morale(g, -14);
              fx.dread(g, 8);
              return '你没有回头。当天夜里，没人愿意上桅杆。';
            }
          }
        ]
      };

      defs.ice = {
        id: 'ice',
        title: '瞭望台的哨声',
        text: '阿海在桅顶拼命吹哨。正前方，一座白色的东西从雨幕里浮出来，比船还高。',
        weight: 2.0,
        cond: function (g) {
          if (!g._near) return false;
          for (let i = 0; i < g._near.bergs.length; i++) {
            const b = g._near.bergs[i];
            if (U.dist(b.x, b.y, g.ship.pos.x, g.ship.pos.y) < 260) return true;
          }
          return false;
        },
        choices: [
          {
            label: '急打右舵',
            hint: '可能擦碰',
            act: function (g) {
              g.ship.heading += 0.6;
              g.ship.speed *= 0.8;
              if (Math.random() < 0.3) {
                G.Ship.hit(g.ship, U.rand(8, 16), g.ship.heading - 0.7, g, '擦过冰山');
                return '船身擦着冰壁转过去，右舷传来一阵刺耳的刮擦声。';
              }
              return '船头堪堪偏开，冰山贴着左舷滑过去，冷气扑在脸上。';
            }
          },
          {
            label: '减速，倒退',
            hint: '安全但耗时',
            act: function (g) {
              g.ship.throttle = 0.1;
              g.ship.speed *= 0.45;
              g.ship.heading += 0.25;
              return '你下令倒车。船慢慢退开，冰山在雾里像一堵会移动的墙。';
            }
          },
          {
            label: '保持航向，赌一把',
            hint: '可能撞上',
            act: function (g) {
              if (Math.random() < 0.65) {
                G.Ship.hit(g.ship, U.rand(22, 40), g.ship.heading, g, '撞上冰山');
                g.ship.speed *= 0.5;
                return '船首撞上冰壁，整个甲板震了一下。前舱开始进水。';
              }
              return '冰山在最后一刻从船边滑过。你听见所有人同时呼出一口气。';
            }
          }
        ]
      };

      // ——— 地标事件 ———
      defs.lm_lighthouse = {
        id: 'lm_lighthouse', landmark: true, title: '断桅灯塔',
        text: '灯塔歪着，像一根断掉的桅杆。灯早就不亮了，塔基上用白漆写着：水位在涨。门虚掩着。',
        choices: [
          {
            label: '登塔搜寻',
            hint: '修正船位，可能找到物资',
            act: function (g) {
              G.Nav.groundFix(g, 25);
              fx.res(g, 'meds', 3);
              fx.res(g, 'coal', 55);
              fx.dread(g, 5);
              return '塔里有一本被水泡烂的航海日志，最后一页写着“别往北”。储物柜里有几瓶药和一袋煤。';
            }
          },
          {
            label: '绕行，不靠近',
            hint: '什么也不会发生',
            act: function () { return '你从灯塔的阴影外绕过去。塔顶的玻璃反射了一下天光。'; }
          }
        ]
      };

      defs.lm_wreck = {
        id: 'lm_wreck', landmark: true, title: '黑帆残骸',
        text: '一艘三桅船半沉在礁石间，船名被藤壶吃掉了。货舱口开着，里面黑得像一口井。',
        choices: [
          {
            label: '打捞货舱',
            hint: '木料 +18，金属 +10，不安 +12',
            act: function (g) {
              fx.res(g, 'wood', 18);
              fx.res(g, 'metal', 10);
              fx.dread(g, 12);
              if (Math.random() < 0.3) fx.injure(g, '感染');
              return '你们从货舱里拖出成捆的木料和几只铅箱。离开时，有人听见船底传来敲门声。';
            }
          },
          {
            label: '在船头立一块木牌',
            hint: '士气 +10',
            act: function (g) {
              fx.morale(g, 10);
              return '铁柱用一块新木板刻了“同行者”三个字，钉在船头。没有人反对。';
            }
          }
        ]
      };

      defs.lm_ruins = {
        id: 'lm_ruins', landmark: true, title: '石像礁',
        text: '礁石上立着七尊没有脸的石像，全都朝着同一个方向。沙滩上有被拖上岸的旧船板。',
        choices: [
          {
            label: '派小艇上岸',
            hint: '可能获得补给，也可能出事',
            act: function (g) {
              const lookout = G.Crew.sumTask(g.crew, 'lookout');
              if (lookout > 0.5 || Math.random() < 0.6) {
                fx.res(g, 'water', 30);
                fx.res(g, 'food', 15);
                fx.dread(g, 8);
                G.Nav.groundFix(g, 40);
                return '小艇在礁石背后找到一潭雨水和几箱罐头。石像的脸全被凿掉了，凿痕很新。';
              }
              const name = fx.injure(g, '摔伤');
              fx.dread(g, 8);
              return '小艇在礁石上翻了。' + name + '被拖回来，膝盖肿得像面包。';
            }
          },
          {
            label: '保持距离',
            hint: '不安 -3',
            act: function (g) { fx.dread(g, -3); return '你让船离礁石远一点。那些石像一直朝着同一个方向。'; }
          }
        ]
      };

      defs.lm_port = {
        id: 'lm_port', landmark: true, title: '漂流补给站',
        text: '一座用废船拼起来的浮台，挂着褪色的旗。老板是个只剩一条腿的老头，只换不卖，柜台上有秤。',
        choices: [
          {
            label: '用金属换煤',
            hint: '金属 -8，煤 +160',
            req: function (g) { return g.res.metal >= 8; },
            act: function (g) {
              fx.res(g, 'metal', -8);
              fx.res(g, 'coal', 160);
              return '老头用钩子把煤袋拖过来，秤砣压得很低。他说：“往南，别往北。”';
            }
          },
          {
            label: '用金属换水和食物',
            hint: '金属 -6，淡水 +40，食物 +25',
            req: function (g) { return g.res.metal >= 6; },
            act: function (g) {
              fx.res(g, 'metal', -6);
              fx.res(g, 'water', 40);
              fx.res(g, 'food', 25);
              return '你换到两桶淡水和一箱咸鱼。老头数金属的时候，一直盯着你的船。';
            }
          },
          {
            label: '离开',
            act: function () { return '浮台在船尾越来越小。老头还站在原处，像一根没拔掉的钉子。'; }
          }
        ]
      };

      defs.lm_ghost = {
        id: 'lm_ghost', landmark: true, title: '无风湾',
        text: '这里的海面平得像镜子。没有风，没有浪，连引擎声都像被吸走了。罗盘慢慢转了一圈。',
        choices: [
          {
            label: '下锚，测深',
            hint: '定位修正，不安 +15',
            act: function (g) {
              G.Nav.groundFix(g, 60);
              fx.dread(g, 15);
              fx.schedule('phantom', 25, null);
              return '铅锤放下去，四十米还没到底。你让人收绳时，绳子上挂着一缕头发。';
            }
          },
          {
            label: '立刻离开',
            hint: '士气 -3',
            act: function (g) {
              fx.morale(g, -3);
              g.ship.throttle = 1;
              return '你全速离开。引擎声回来的一瞬间，所有人都松了一口气。';
            }
          }
        ]
      };

      defs.lm_whale = {
        id: 'lm_whale', landmark: true, title: '鲸歌海域',
        text: '这里的水是深绿色的。鲸歌从船底穿过去，像一把很慢的琴。远处的浮冰上停着几只海鸟。',
        choices: [
          {
            label: '捕一头鲸',
            hint: '鲜食 +55，可能受伤',
            act: function (g) {
              fx.res(g, 'food', 55);
              if (Math.random() < 0.3) fx.injure(g, '骨折');
              return '小艇拖回一头鲸。血在绿色的水里散开，海鸟落下来，又飞走。';
            }
          },
          {
            label: '听鲸歌，休息半天',
            hint: '士气 +14，疲劳下降',
            act: function (g) {
              fx.morale(g, 14);
              for (let i = 0; i < g.crew.length; i++) if (g.crew[i].alive) g.crew[i].fatigue = Math.max(0, g.crew[i].fatigue - 10);
              return '你下令停车。鲸歌持续了很久，有人靠着缆绳睡着了。';
            }
          }
        ]
      };
    }
  });
})();
