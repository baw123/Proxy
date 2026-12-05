/**
 * 喜马拉雅去广告合并脚本
 * 适用：Surge 6
 * 由 Loon 3.5.3 复写规则转换
 *
 * 请求阶段：reject_dict(200) 类规则
 * 响应阶段：jq / delete / mock 类规则
 */

// ========== 工具函数 ==========

function rejectDict200() {
  // 模拟 Loon 的 reject_dict(200)：返回空 JSON 字典，状态码 200
  $done({
    status: 200,
    body: "{}",
    headers: { "Content-Type": "application/json" }
  });
}

function passThrough() {
  // 不匹配任何规则时放行
  $done({});
}

function delPath(obj, path) {
  // 删除对象上的点分路径，例如 "data.freeListenV2"
  if (!obj || typeof obj !== "object") return;
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] == null || typeof cur[parts[i]] !== "object") return;
    cur = cur[parts[i]];
  }
  delete cur[parts[parts.length - 1]];
}

function parseBody() {
  try {
    return JSON.parse($response.body);
  } catch (e) {
    return null;
  }
}

function doneJson(obj) {
  $done({ body: JSON.stringify(obj) });
}

// ========== 请求阶段规则 ==========

function handleRequest(url) {
  // 1. 搜索热词/引导词 -> reject_dict(200)
  if (/^https?:\/\/(search|searchwsa)\.ximalaya\.com\/hub\/(guideWord|hotWord)V\d+\//i.test(url)) {
    return rejectDict200();
  }

  // 2. scene/listen/refresh -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/discovery-feed\/v\d+\/scene\/listen\/refresh\?/i.test(url)) {
    return rejectDict200();
  }

  // 3. 签到信息 -> reject_dict(200)
  if (/^https?:\/\/(m|mwsa)\.ximalaya\.com\/x-web-activity\/signIn\/getHomePageSignInInfo\//i.test(url)) {
    return rejectDict200();
  }

  // 4. tagAlbumList -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/subscribe\/v\d+\/subscribe\/tagAlbumList$/i.test(url)) {
    return rejectDict200();
  }

  // 5. track-feed chase/recommend -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/track-feed\/v\d+\/chase\/recommend\//i.test(url)) {
    return rejectDict200();
  }

  // 6. social-web follow-stream category -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/social-web\/follow-stream\/category\/\d+$/i.test(url)) {
    return rejectDict200();
  }

  // 7. playpage recommendContentV\d -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/mobile-playpage\/playpage\/recommendContentV\d+\//i.test(url)) {
    return rejectDict200();
  }

  // 8. playpage recommend/resource/allocation -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/mobile-playpage\/playpage\/recommend\/resource\/allocation\//i.test(url)) {
    return rejectDict200();
  }

  // 9. firework-portal sync -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/firework-portal\/v\d+\/sync\?/i.test(url)) {
    return rejectDict200();
  }

  // 10. business-sale-promotion-guide-mobile-web popup -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/business-sale-promotion-guide-mobile-web\/popup\//i.test(url)) {
    return rejectDict200();
  }

  // 11. app-skin-service skin setting info -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/app-skin-service\/skin\/setting\/info\//i.test(url)) {
    return rejectDict200();
  }

  // 12. live subscribe status -> reject_dict(200)
  if (/^https?:\/\/(live|livewsa)\.ximalaya\.com\/lamia\/v1\/subscribe\/status$/i.test(url)) {
    return rejectDict200();
  }

  // 13. subscribe recommend -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/subscribe\/v\d+\/subscribe\/recommend\?/i.test(url)) {
    return rejectDict200();
  }

  // 14. mobile-user purchased recommend -> reject_dict(200)
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/mobile-user\/v\d+\/purchased\/recommend\//i.test(url)) {
    return rejectDict200();
  }

  // 未匹配任何请求规则，放行
  return passThrough();
}

// ========== 响应阶段规则 ==========

function handleResponse(url, body) {
  // 1. discovery-feed mix 过滤 SceneListenCard
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/discovery-feed\/v\d+\/mix\//i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    if (Array.isArray(obj.heData)) {
      obj.heData = obj.heData.filter(item => {
        const list = item && item.item && Array.isArray(item.item.list) ? item.item.list : [];
        return !list.some(x => x && x.bizType === "SceneListenCard");
      });
    }
    return doneJson(obj);
  }

  // 2. customCategories 过滤 直播/123狂欢节/SVIP
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/discovery-category\/customCategories\//i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    const re = /直播|123狂欢节|SVIP/i;

    function filterItemList(category) {
      if (category && Array.isArray(category.itemList)) {
        category.itemList = category.itemList.filter(x => !(x && re.test(x.title || "")));
      }
      return category;
    }

    if (Array.isArray(obj.categoryList)) {
      obj.categoryList = obj.categoryList.map(filterItemList);
    }
    if (Array.isArray(obj.customCategoryList)) {
      obj.customCategoryList = obj.customCategoryList.filter(x => !(x && re.test(x.title || "")));
    }
    return doneJson(obj);
  }

  // 3. football-portal 删除 json.ad / json.toc
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/football-portal\/diff2\/batch\?/i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    delPath(obj, "json.ad");
    delPath(obj, "json.toc");
    return doneJson(obj);
  }

  // 4. customTabs 过滤“大赛”
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/nexus-web\/v\d+\/tabs\/customTabs\?/i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    if (obj.data && Array.isArray(obj.data.feedTabs)) {
      obj.data.feedTabs = obj.data.feedTabs.filter(x => x && x.name !== "大赛");
    }
    return doneJson(obj);
  }

  // 5. community square stream -> mock JSON
  if (/^https?:\/\/(m|mwsa)\.ximalaya\.com\/community\/square\/v\d+\/stream\?/i.test(url)) {
    const mock = {
      data: {
        cards: [
          { content: {}, type: "RECOMMENDS" }
        ]
      },
      ret: 0
    };
    $done({
      status: 200,
      body: JSON.stringify(mock),
      headers: { "Content-Type": "application/json" }
    });
    return;
  }

  // 6. mobile-playpage tabs/v2 删除 resourceMap 字段
  if (/^https?:\/\/mobwsa\.ximalaya\.com\/mobile-playpage\/playpage\/tabs\/v2\//i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    delPath(obj, "data.playpage.resourceMap.defaultResource");
    delPath(obj, "data.playpage.resourceMap.playPageTip");
    return doneJson(obj);
  }

  // 7. mobile-user homePage 删除 data.freeListenV2
  if (/^https?:\/\/(mobile|mobilehera|mobwsa)\.ximalaya\.com\/mobile-user\/v\d+\/homePage\//i.test(url)) {
    const obj = parseBody();
    if (!obj) return passThrough();

    // 7a. 删除 freeListenV2
    if (obj.data) {
      delete obj.data.freeListenV2;
    }

    // 7b. serviceModule.entrances 仅保留“全部服务”
    if (obj.data && obj.data.serviceModule && Array.isArray(obj.data.serviceModule.entrances)) {
      obj.data.serviceModule.entrances = obj.data.serviceModule.entrances.filter(
        x => x && x.name === "全部服务"
      );
    }

    return doneJson(obj);
  }

  // 未匹配任何响应规则，放行
  return passThrough();
}

// ========== 入口分发 ==========

(function main() {
  const url = $request.url || "";
  const isRequest = typeof $response === "undefined";

  if (isRequest) {
    handleRequest(url);
  } else {
    handleResponse(url, $response.body);
  }
})();
